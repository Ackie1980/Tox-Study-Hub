/**
 * Request Deduplicator
 *
 * Prevents multiple identical MCP requests from being sent simultaneously.
 * When duplicate requests arrive, they wait for the first request to complete
 * and share its result.
 */

import Redis from 'ioredis';
import { logger } from './logger.js';

interface DeduplicationResult {
  isDuplicate: boolean;
  waitKey?: string;
}

export class RequestDeduplicator {
  private redis: Redis;
  private subscriber: Redis;
  private pendingWaiters: Map<string, Array<(result: unknown) => void>> = new Map();
  private dedupWindowMs: number;

  constructor(redisUrl: string, dedupWindowMs: number) {
    this.redis = new Redis(redisUrl, { lazyConnect: true });
    this.subscriber = new Redis(redisUrl, { lazyConnect: true });
    this.dedupWindowMs = dedupWindowMs;
  }

  async connect(): Promise<void> {
    await this.redis.connect();
    await this.subscriber.connect();

    // Subscribe to result notifications
    await this.subscriber.psubscribe('dedup:result:*');
    await this.subscriber.psubscribe('dedup:error:*');

    this.subscriber.on('pmessage', (_pattern, channel, message) => {
      const key = channel.replace('dedup:result:', '').replace('dedup:error:', '');
      const waiters = this.pendingWaiters.get(key);

      if (waiters) {
        const isError = channel.startsWith('dedup:error:');
        const data = JSON.parse(message);

        waiters.forEach((resolve) => {
          if (isError) {
            resolve(null);
          } else {
            resolve(data);
          }
        });

        this.pendingWaiters.delete(key);
      }
    });

    logger.info('Request deduplicator connected');
  }

  async disconnect(): Promise<void> {
    await this.subscriber.punsubscribe();
    await this.subscriber.quit();
    await this.redis.quit();
  }

  /**
   * Check if there's already an in-flight request with this key.
   * If not, register this request as the primary.
   */
  async checkOrRegister(key: string, requestId: string): Promise<DeduplicationResult> {
    const lockKey = `dedup:lock:${key}`;
    const ttlSeconds = Math.ceil(this.dedupWindowMs / 1000) + 5; // Add buffer

    // Try to acquire lock
    const acquired = await this.redis.set(lockKey, requestId, 'EX', ttlSeconds, 'NX');

    if (acquired) {
      logger.debug({ key, requestId }, 'Acquired dedup lock');
      return { isDuplicate: false };
    }

    logger.debug({ key, requestId }, 'Request is duplicate');
    return { isDuplicate: true, waitKey: key };
  }

  /**
   * Wait for the result of a duplicate request
   */
  async waitForResult(key: string, timeoutMs: number): Promise<unknown | null> {
    return new Promise((resolve) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        const waiters = this.pendingWaiters.get(key);
        if (waiters) {
          const index = waiters.indexOf(resolve);
          if (index > -1) {
            waiters.splice(index, 1);
          }
          if (waiters.length === 0) {
            this.pendingWaiters.delete(key);
          }
        }
        resolve(null);
      }, timeoutMs);

      // Register as waiter
      const resolve_ = (result: unknown) => {
        clearTimeout(timeout);
        resolve(result);
      };

      const waiters = this.pendingWaiters.get(key) || [];
      waiters.push(resolve_);
      this.pendingWaiters.set(key, waiters);

      // Check if result already exists
      this.redis.get(`dedup:result:${key}`).then((existingResult) => {
        if (existingResult) {
          clearTimeout(timeout);
          resolve(JSON.parse(existingResult));
        }
      });
    });
  }

  /**
   * Set the result for a request, notifying all waiters
   */
  async setResult(key: string, result: unknown): Promise<void> {
    const resultKey = `dedup:result:${key}`;
    const resultJson = JSON.stringify(result);

    // Store result briefly for late waiters
    await this.redis.setex(resultKey, 10, resultJson);

    // Publish to waiters
    await this.redis.publish(`dedup:result:${key}`, resultJson);

    logger.debug({ key }, 'Published dedup result');
  }

  /**
   * Set an error for a request, notifying all waiters
   */
  async setError(key: string, error: string): Promise<void> {
    await this.redis.publish(`dedup:error:${key}`, JSON.stringify({ error }));
    logger.debug({ key, error }, 'Published dedup error');
  }

  /**
   * Unregister a request (release the lock)
   */
  async unregister(key: string, requestId: string): Promise<void> {
    const lockKey = `dedup:lock:${key}`;

    // Only delete if we own the lock
    const currentOwner = await this.redis.get(lockKey);
    if (currentOwner === requestId) {
      await this.redis.del(lockKey);
      logger.debug({ key, requestId }, 'Released dedup lock');
    }
  }
}
