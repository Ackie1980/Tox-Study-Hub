/**
 * Configuration management for MCP Caching Proxy
 */

import { z } from 'zod';

const ConfigSchema = z.object({
  redisUrl: z.string().default('redis://localhost:6379'),
  databaseUrl: z.string().default('postgresql://claude:claudedb@localhost:5432/claude_data'),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  cacheTtlDefault: z.number().default(300),      // 5 minutes
  cacheTtlFilesystem: z.number().default(60),    // 1 minute
  cacheTtlDatabase: z.number().default(120),     // 2 minutes
  cacheTtlWeb: z.number().default(600),          // 10 minutes
  dedupWindowMs: z.number().default(5000),       // 5 seconds
  maxConcurrentRequests: z.number().default(5),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(): Config {
  const rawConfig = {
    redisUrl: process.env.REDIS_URL,
    databaseUrl: process.env.DATABASE_URL,
    logLevel: process.env.LOG_LEVEL,
    cacheTtlDefault: process.env.CACHE_TTL_DEFAULT ? parseInt(process.env.CACHE_TTL_DEFAULT) : undefined,
    cacheTtlFilesystem: process.env.CACHE_TTL_FILESYSTEM ? parseInt(process.env.CACHE_TTL_FILESYSTEM) : undefined,
    cacheTtlDatabase: process.env.CACHE_TTL_DATABASE ? parseInt(process.env.CACHE_TTL_DATABASE) : undefined,
    cacheTtlWeb: process.env.CACHE_TTL_WEB ? parseInt(process.env.CACHE_TTL_WEB) : undefined,
    dedupWindowMs: process.env.DEDUP_WINDOW_MS ? parseInt(process.env.DEDUP_WINDOW_MS) : undefined,
    maxConcurrentRequests: process.env.MAX_CONCURRENT_REQUESTS ? parseInt(process.env.MAX_CONCURRENT_REQUESTS) : undefined,
  };

  // Remove undefined values
  const cleanConfig = Object.fromEntries(
    Object.entries(rawConfig).filter(([_, v]) => v !== undefined)
  );

  return ConfigSchema.parse(cleanConfig);
}
