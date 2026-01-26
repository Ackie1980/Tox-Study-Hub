/**
 * MCP Caching Proxy Server
 *
 * This proxy sits between Claude Desktop and MCP servers to:
 * 1. Cache responses in Redis (fast) and PostgreSQL (persistent)
 * 2. Deduplicate simultaneous identical requests
 * 3. Rate limit requests to prevent resource exhaustion
 * 4. Provide metrics and monitoring
 */

import express, { Request, Response, NextFunction } from 'express';
import { createHash } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { CacheManager } from './cache.js';
import { RequestDeduplicator } from './deduplicator.js';
import { MCPForwarder } from './forwarder.js';
import { MetricsCollector } from './metrics.js';
import { Config, loadConfig } from './config.js';
import { logger } from './logger.js';

const app = express();
app.use(express.json({ limit: '10mb' }));

// Global instances
let cacheManager: CacheManager;
let deduplicator: RequestDeduplicator;
let forwarder: MCPForwarder;
let metrics: MetricsCollector;
let config: Config;

/**
 * Generate a cache key for an MCP request
 */
function generateCacheKey(server: string, method: string, params: unknown): string {
  const hash = createHash('sha256')
    .update(JSON.stringify({ server, method, params }))
    .digest('hex')
    .substring(0, 16);
  return `mcp:${server}:${method}:${hash}`;
}

/**
 * Health check endpoint
 */
app.get('/health', async (_req: Request, res: Response) => {
  try {
    const redisHealth = await cacheManager.healthCheck();
    const dbHealth = await metrics.healthCheck();

    res.json({
      status: redisHealth && dbHealth ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        redis: redisHealth ? 'healthy' : 'unhealthy',
        postgres: dbHealth ? 'healthy' : 'unhealthy',
      },
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Metrics endpoint
 */
app.get('/metrics', async (_req: Request, res: Response) => {
  try {
    const metricsData = await metrics.getMetrics();
    res.json(metricsData);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

/**
 * Cache statistics endpoint
 */
app.get('/cache/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await cacheManager.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch cache stats' });
  }
});

/**
 * Clear cache endpoint
 */
app.delete('/cache', async (req: Request, res: Response) => {
  try {
    const { server, method } = req.query;
    await cacheManager.clear(server as string, method as string);
    res.json({ success: true, message: 'Cache cleared' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to clear cache' });
  }
});

/**
 * Main MCP proxy endpoint
 */
app.post('/mcp/:server', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();
  const { server } = req.params;
  const { method, params, id } = req.body;

  logger.info({ requestId, server, method }, 'Received MCP request');

  try {
    // Generate cache key
    const cacheKey = generateCacheKey(server, method, params);

    // Check if this is a cacheable request
    const isCacheable = isRequestCacheable(method);

    if (isCacheable) {
      // Try cache first
      const cachedResponse = await cacheManager.get(cacheKey);
      if (cachedResponse) {
        const responseTime = Date.now() - startTime;
        logger.info({ requestId, server, method, responseTime, cacheHit: true }, 'Cache hit');

        await metrics.recordRequest(server, method, responseTime, true, false);

        return res.json({
          jsonrpc: '2.0',
          id,
          result: cachedResponse,
          _meta: { cached: true, cacheKey, responseTime },
        });
      }
    }

    // Check for duplicate in-flight request
    const dedupResult = await deduplicator.checkOrRegister(cacheKey, requestId);

    if (dedupResult.isDuplicate) {
      // Wait for the original request to complete
      logger.info({ requestId, server, method }, 'Waiting for duplicate request');

      const result = await deduplicator.waitForResult(cacheKey, config.dedupWindowMs);
      const responseTime = Date.now() - startTime;

      if (result) {
        logger.info({ requestId, server, method, responseTime }, 'Got result from duplicate');
        await metrics.recordRequest(server, method, responseTime, true, false);

        return res.json({
          jsonrpc: '2.0',
          id,
          result,
          _meta: { deduplicated: true, responseTime },
        });
      }
    }

    // Forward request to actual MCP server
    try {
      const result = await forwarder.forward(server, method, params);
      const responseTime = Date.now() - startTime;

      logger.info({ requestId, server, method, responseTime }, 'MCP request completed');

      // Cache the result
      if (isCacheable && result) {
        const ttl = getCacheTTL(server, method);
        await cacheManager.set(cacheKey, result, ttl, { server, method });
      }

      // Notify deduplicator
      await deduplicator.setResult(cacheKey, result);

      await metrics.recordRequest(server, method, responseTime, false, false);

      return res.json({
        jsonrpc: '2.0',
        id,
        result,
        _meta: { cached: false, responseTime },
      });
    } catch (forwardError) {
      const responseTime = Date.now() - startTime;
      const errorMessage = forwardError instanceof Error ? forwardError.message : 'Unknown error';

      logger.error({ requestId, server, method, error: errorMessage }, 'MCP forward failed');

      await deduplicator.setError(cacheKey, errorMessage);
      await metrics.recordRequest(server, method, responseTime, false, true, errorMessage);

      return res.status(502).json({
        jsonrpc: '2.0',
        id,
        error: {
          code: -32603,
          message: errorMessage,
        },
      });
    } finally {
      // Clean up deduplicator registration
      await deduplicator.unregister(cacheKey, requestId);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ requestId, server, method, error: errorMessage }, 'Request processing failed');

    return res.status(500).json({
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: 'Internal proxy error',
      },
    });
  }
});

/**
 * Determine if a request method is cacheable
 */
function isRequestCacheable(method: string): boolean {
  // These methods modify state and should not be cached
  const nonCacheableMethods = [
    'tools/call',
    'write',
    'create',
    'update',
    'delete',
    'execute',
    'run',
  ];

  return !nonCacheableMethods.some((m) => method.toLowerCase().includes(m));
}

/**
 * Get cache TTL based on server and method
 */
function getCacheTTL(server: string, method: string): number {
  // File system operations: short TTL (files change frequently)
  if (server.includes('filesystem') || method.includes('file')) {
    return config.cacheTtlFilesystem;
  }

  // Database queries: medium TTL
  if (server.includes('postgres') || server.includes('sqlite') || server.includes('database')) {
    return config.cacheTtlDatabase;
  }

  // Web/search results: longer TTL
  if (server.includes('web') || server.includes('search') || server.includes('brave')) {
    return config.cacheTtlWeb;
  }

  // Default TTL
  return config.cacheTtlDefault;
}

/**
 * Error handling middleware
 */
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error({ error: err.message, stack: err.stack }, 'Unhandled error');
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
  });
});

/**
 * Initialize and start the server
 */
async function main() {
  try {
    // Load configuration
    config = loadConfig();
    logger.info({ config }, 'Configuration loaded');

    // Initialize services
    cacheManager = new CacheManager(config.redisUrl, config.databaseUrl);
    await cacheManager.connect();
    logger.info('Cache manager connected');

    deduplicator = new RequestDeduplicator(config.redisUrl, config.dedupWindowMs);
    await deduplicator.connect();
    logger.info('Request deduplicator connected');

    forwarder = new MCPForwarder(config.maxConcurrentRequests);
    logger.info('MCP forwarder initialized');

    metrics = new MetricsCollector(config.databaseUrl);
    await metrics.connect();
    logger.info('Metrics collector connected');

    // Start server
    const port = process.env.PORT || 8080;
    app.listen(port, () => {
      logger.info({ port }, 'MCP Caching Proxy started');
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('Shutting down...');
      await cacheManager.disconnect();
      await deduplicator.disconnect();
      await metrics.disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

main();
