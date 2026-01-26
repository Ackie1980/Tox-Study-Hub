/**
 * Metrics Collector
 *
 * Collects and stores metrics about MCP requests for monitoring and analysis
 */

import { Pool } from 'pg';
import { logger } from './logger.js';

export class MetricsCollector {
  private pgPool: Pool;

  constructor(databaseUrl: string) {
    this.pgPool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      idleTimeoutMillis: 30000,
    });
  }

  async connect(): Promise<void> {
    const client = await this.pgPool.connect();
    client.release();
    logger.info('Metrics collector connected');
  }

  async disconnect(): Promise<void> {
    await this.pgPool.end();
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.pgPool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Record an MCP request metric
   */
  async recordRequest(
    serverName: string,
    method: string,
    responseTimeMs: number,
    cacheHit: boolean,
    errorOccurred: boolean,
    errorMessage?: string
  ): Promise<void> {
    try {
      await this.pgPool.query(
        `INSERT INTO mcp_request_metrics
           (server_name, method, response_time_ms, cache_hit, error_occurred, error_message)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [serverName, method, responseTimeMs, cacheHit, errorOccurred, errorMessage || null]
      );
    } catch (error) {
      logger.error({ error, serverName, method }, 'Failed to record metrics');
    }
  }

  /**
   * Get aggregated metrics
   */
  async getMetrics(): Promise<object> {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    try {
      // Overall stats (last 24 hours)
      const overallStats = await this.pgPool.query(`
        SELECT
          COUNT(*) as total_requests,
          AVG(response_time_ms)::integer as avg_response_time,
          PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY response_time_ms)::integer as p50_response_time,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms)::integer as p95_response_time,
          PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY response_time_ms)::integer as p99_response_time,
          SUM(CASE WHEN cache_hit THEN 1 ELSE 0 END)::float / NULLIF(COUNT(*), 0) * 100 as cache_hit_rate,
          SUM(CASE WHEN error_occurred THEN 1 ELSE 0 END)::float / NULLIF(COUNT(*), 0) * 100 as error_rate
        FROM mcp_request_metrics
        WHERE created_at > $1
      `, [oneDayAgo]);

      // Stats by server (last 24 hours)
      const byServer = await this.pgPool.query(`
        SELECT
          server_name,
          COUNT(*) as total_requests,
          AVG(response_time_ms)::integer as avg_response_time,
          SUM(CASE WHEN cache_hit THEN 1 ELSE 0 END)::float / NULLIF(COUNT(*), 0) * 100 as cache_hit_rate,
          SUM(CASE WHEN error_occurred THEN 1 ELSE 0 END)::float / NULLIF(COUNT(*), 0) * 100 as error_rate
        FROM mcp_request_metrics
        WHERE created_at > $1
        GROUP BY server_name
        ORDER BY total_requests DESC
      `, [oneDayAgo]);

      // Recent requests (last hour)
      const recentStats = await this.pgPool.query(`
        SELECT
          COUNT(*) as requests_last_hour,
          AVG(response_time_ms)::integer as avg_response_time_last_hour,
          SUM(CASE WHEN cache_hit THEN 1 ELSE 0 END) as cache_hits_last_hour,
          SUM(CASE WHEN error_occurred THEN 1 ELSE 0 END) as errors_last_hour
        FROM mcp_request_metrics
        WHERE created_at > $1
      `, [oneHourAgo]);

      // Top errors (last 24 hours)
      const topErrors = await this.pgPool.query(`
        SELECT
          server_name,
          method,
          error_message,
          COUNT(*) as error_count
        FROM mcp_request_metrics
        WHERE created_at > $1 AND error_occurred = true
        GROUP BY server_name, method, error_message
        ORDER BY error_count DESC
        LIMIT 10
      `, [oneDayAgo]);

      // Requests per minute (last hour)
      const requestsPerMinute = await this.pgPool.query(`
        SELECT
          date_trunc('minute', created_at) as minute,
          COUNT(*) as requests
        FROM mcp_request_metrics
        WHERE created_at > $1
        GROUP BY date_trunc('minute', created_at)
        ORDER BY minute DESC
        LIMIT 60
      `, [oneHourAgo]);

      return {
        timestamp: now.toISOString(),
        overall: overallStats.rows[0],
        byServer: byServer.rows,
        recentStats: recentStats.rows[0],
        topErrors: topErrors.rows,
        requestsPerMinute: requestsPerMinute.rows,
      };
    } catch (error) {
      logger.error({ error }, 'Failed to get metrics');
      throw error;
    }
  }

  /**
   * Clean up old metrics data
   */
  async cleanup(retentionDays: number = 7): Promise<number> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const result = await this.pgPool.query(
      'DELETE FROM mcp_request_metrics WHERE created_at < $1',
      [cutoff]
    );

    logger.info({ deletedRows: result.rowCount, retentionDays }, 'Cleaned up old metrics');
    return result.rowCount || 0;
  }
}
