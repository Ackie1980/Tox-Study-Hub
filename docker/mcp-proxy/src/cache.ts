/**
 * Cache Manager - Handles Redis and PostgreSQL caching
 *
 * Two-tier caching strategy:
 * - Redis: Fast, ephemeral cache for hot data
 * - PostgreSQL: Persistent cache for longer-term storage and analytics
 */

import Redis from 'ioredis';
import { Pool, PoolClient } from 'pg';
import { logger } from './logger.js';

interface CacheMetadata {
  server: string;
  method: string;
  [key: string]: unknown;
}

interface CacheEntry {
  data: unknown;
  metadata: CacheMetadata;
  createdAt: string;
  expiresAt: string;
}

export class CacheManager {
  private redis: Redis;
  private pgPool: Pool;
  private connected = false;

  constructor(redisUrl: string, databaseUrl: string) {
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      lazyConnect: true,
    });

    this.pgPool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }

  async connect(): Promise<void> {
    await this.redis.connect();

    // Test PostgreSQL connection
    const client = await this.pgPool.connect();
    client.release();

    this.connected = true;
    logger.info('Cache manager connected to Redis and PostgreSQL');
  }

  async disconnect(): Promise<void> {
    await this.redis.quit();
    await this.pgPool.end();
    this.connected = false;
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.redis.ping();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get cached value (tries Redis first, then PostgreSQL)
   */
  async get(key: string): Promise<unknown | null> {
    try {
      // Try Redis first
      const redisValue = await this.redis.get(key);
      if (redisValue) {
        const entry: CacheEntry = JSON.parse(redisValue);
        logger.debug({ key }, 'Redis cache hit');

        // Update hit count in background
        this.updateHitCount(key).catch((err) =>
          logger.error({ err, key }, 'Failed to update hit count')
        );

        return entry.data;
      }

      // Try PostgreSQL
      const pgResult = await this.pgPool.query(
        `SELECT response_data FROM mcp_cache
         WHERE cache_key = $1 AND expires_at > NOW()`,
        [key]
      );

      if (pgResult.rows.length > 0) {
        const data = pgResult.rows[0].response_data;
        logger.debug({ key }, 'PostgreSQL cache hit');

        // Warm Redis cache
        const ttl = await this.getRemainingTTL(key);
        if (ttl > 0) {
          await this.redis.setex(
            key,
            ttl,
            JSON.stringify({
              data,
              metadata: {},
              createdAt: new Date().toISOString(),
              expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
            })
          );
        }

        // Update hit count
        await this.updateHitCount(key);

        return data;
      }

      return null;
    } catch (error) {
      logger.error({ error, key }, 'Cache get failed');
      return null;
    }
  }

  /**
   * Set cached value in both Redis and PostgreSQL
   */
  async set(
    key: string,
    data: unknown,
    ttlSeconds: number,
    metadata: CacheMetadata
  ): Promise<void> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

    const entry: CacheEntry = {
      data,
      metadata,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    try {
      // Set in Redis
      await this.redis.setex(key, ttlSeconds, JSON.stringify(entry));

      // Set in PostgreSQL (upsert)
      await this.pgPool.query(
        `INSERT INTO mcp_cache (cache_key, mcp_server, method, request_hash, response_data, metadata, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (cache_key)
         DO UPDATE SET
           response_data = EXCLUDED.response_data,
           metadata = EXCLUDED.metadata,
           expires_at = EXCLUDED.expires_at,
           created_at = NOW()`,
        [
          key,
          metadata.server,
          metadata.method,
          key.split(':').pop() || '',
          JSON.stringify(data),
          JSON.stringify(metadata),
          expiresAt,
        ]
      );

      logger.debug({ key, ttlSeconds }, 'Cache set');
    } catch (error) {
      logger.error({ error, key }, 'Cache set failed');
    }
  }

  /**
   * Clear cache entries
   */
  async clear(server?: string, method?: string): Promise<void> {
    try {
      if (server && method) {
        // Clear specific server/method
        const pattern = `mcp:${server}:${method}:*`;
        const keys = await this.redis.keys(pattern);
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }

        await this.pgPool.query(
          'DELETE FROM mcp_cache WHERE mcp_server = $1 AND method = $2',
          [server, method]
        );
      } else if (server) {
        // Clear all for server
        const pattern = `mcp:${server}:*`;
        const keys = await this.redis.keys(pattern);
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }

        await this.pgPool.query('DELETE FROM mcp_cache WHERE mcp_server = $1', [server]);
      } else {
        // Clear all
        const keys = await this.redis.keys('mcp:*');
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }

        await this.pgPool.query('DELETE FROM mcp_cache');
      }

      logger.info({ server, method }, 'Cache cleared');
    } catch (error) {
      logger.error({ error, server, method }, 'Cache clear failed');
      throw error;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<object> {
    try {
      const redisInfo = await this.redis.info('memory');
      const redisKeys = await this.redis.keys('mcp:*');

      const pgStats = await this.pgPool.query(`
        SELECT
          COUNT(*) as total_entries,
          SUM(hit_count) as total_hits,
          COUNT(*) FILTER (WHERE expires_at > NOW()) as active_entries,
          pg_size_pretty(SUM(pg_column_size(response_data))) as total_size
        FROM mcp_cache
      `);

      const pgByServer = await this.pgPool.query(`
        SELECT mcp_server, COUNT(*) as count, SUM(hit_count) as hits
        FROM mcp_cache
        GROUP BY mcp_server
        ORDER BY hits DESC
      `);

      return {
        redis: {
          keysCount: redisKeys.length,
          memoryUsage: redisInfo.match(/used_memory_human:(\S+)/)?.[1] || 'unknown',
        },
        postgres: {
          ...pgStats.rows[0],
          byServer: pgByServer.rows,
        },
      };
    } catch (error) {
      logger.error({ error }, 'Failed to get cache stats');
      throw error;
    }
  }

  private async updateHitCount(key: string): Promise<void> {
    await this.pgPool.query(
      `UPDATE mcp_cache
       SET hit_count = hit_count + 1, last_accessed_at = NOW()
       WHERE cache_key = $1`,
      [key]
    );
  }

  private async getRemainingTTL(key: string): Promise<number> {
    const result = await this.pgPool.query(
      `SELECT EXTRACT(EPOCH FROM (expires_at - NOW()))::integer as ttl
       FROM mcp_cache
       WHERE cache_key = $1`,
      [key]
    );

    return result.rows[0]?.ttl || 0;
  }
}
