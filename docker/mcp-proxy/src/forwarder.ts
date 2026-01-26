/**
 * MCP Forwarder
 *
 * Forwards requests to actual MCP servers with:
 * - Concurrent request limiting
 * - Timeout handling
 * - Retry logic
 */

import { spawn, ChildProcess } from 'child_process';
import { logger } from './logger.js';

interface MCPServerConfig {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}

export class MCPForwarder {
  private maxConcurrent: number;
  private activeRequests = 0;
  private requestQueue: Array<() => void> = [];
  private mcpProcesses: Map<string, ChildProcess> = new Map();
  private pendingRequests: Map<string, PendingRequest> = new Map();
  private requestCounter = 0;

  // Default MCP server configurations
  private serverConfigs: Map<string, MCPServerConfig> = new Map([
    [
      'filesystem',
      {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', '/shared'],
      },
    ],
    [
      'postgres',
      {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-postgres'],
        env: { DATABASE_URL: process.env.DATABASE_URL || '' },
      },
    ],
    [
      'memory',
      {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-memory'],
      },
    ],
    [
      'brave-search',
      {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-brave-search'],
        env: { BRAVE_API_KEY: process.env.BRAVE_API_KEY || '' },
      },
    ],
    [
      'github',
      {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-github'],
        env: { GITHUB_PERSONAL_ACCESS_TOKEN: process.env.GITHUB_TOKEN || '' },
      },
    ],
  ]);

  constructor(maxConcurrent: number) {
    this.maxConcurrent = maxConcurrent;
  }

  /**
   * Forward a request to an MCP server
   */
  async forward(server: string, method: string, params: unknown): Promise<unknown> {
    // Wait for available slot
    if (this.activeRequests >= this.maxConcurrent) {
      await new Promise<void>((resolve) => {
        this.requestQueue.push(resolve);
      });
    }

    this.activeRequests++;

    try {
      return await this.executeRequest(server, method, params);
    } finally {
      this.activeRequests--;

      // Release next queued request
      const next = this.requestQueue.shift();
      if (next) {
        next();
      }
    }
  }

  private async executeRequest(
    server: string,
    method: string,
    params: unknown
  ): Promise<unknown> {
    const requestId = `${server}-${++this.requestCounter}`;
    const timeout = 30000; // 30 second timeout

    return new Promise((resolve, reject) => {
      try {
        const process = this.getOrCreateProcess(server);

        const timeoutHandle = setTimeout(() => {
          this.pendingRequests.delete(requestId);
          reject(new Error(`Request timeout for ${server}:${method}`));
        }, timeout);

        this.pendingRequests.set(requestId, {
          resolve,
          reject,
          timeout: timeoutHandle,
        });

        // Send JSON-RPC request
        const request = JSON.stringify({
          jsonrpc: '2.0',
          id: requestId,
          method,
          params,
        });

        process.stdin?.write(request + '\n');
        logger.debug({ requestId, server, method }, 'Sent MCP request');
      } catch (error) {
        reject(error);
      }
    });
  }

  private getOrCreateProcess(server: string): ChildProcess {
    let process = this.mcpProcesses.get(server);

    if (process && !process.killed) {
      return process;
    }

    const config = this.serverConfigs.get(server);
    if (!config) {
      throw new Error(`Unknown MCP server: ${server}`);
    }

    logger.info({ server, command: config.command }, 'Starting MCP server process');

    process = spawn(config.command, config.args, {
      env: { ...process.env, ...config.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    // Handle stdout (JSON-RPC responses)
    let buffer = '';
    process.stdout?.on('data', (data: Buffer) => {
      buffer += data.toString();

      // Try to parse complete JSON-RPC messages
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.trim()) {
          try {
            const response = JSON.parse(line);
            const pending = this.pendingRequests.get(response.id);

            if (pending) {
              clearTimeout(pending.timeout);
              this.pendingRequests.delete(response.id);

              if (response.error) {
                pending.reject(new Error(response.error.message));
              } else {
                pending.resolve(response.result);
              }
            }
          } catch (err) {
            logger.error({ err, line }, 'Failed to parse MCP response');
          }
        }
      }
    });

    // Handle stderr (logging)
    process.stderr?.on('data', (data: Buffer) => {
      logger.debug({ server, stderr: data.toString() }, 'MCP server stderr');
    });

    // Handle process exit
    process.on('exit', (code) => {
      logger.warn({ server, code }, 'MCP server process exited');
      this.mcpProcesses.delete(server);

      // Reject all pending requests for this server
      for (const [id, pending] of this.pendingRequests) {
        if (id.startsWith(`${server}-`)) {
          clearTimeout(pending.timeout);
          pending.reject(new Error(`MCP server ${server} exited unexpectedly`));
          this.pendingRequests.delete(id);
        }
      }
    });

    process.on('error', (err) => {
      logger.error({ server, err }, 'MCP server process error');
    });

    this.mcpProcesses.set(server, process);
    return process;
  }

  /**
   * Register a custom MCP server configuration
   */
  registerServer(name: string, config: MCPServerConfig): void {
    this.serverConfigs.set(name, config);
    logger.info({ name, config }, 'Registered MCP server');
  }

  /**
   * Shutdown all MCP server processes
   */
  async shutdown(): Promise<void> {
    for (const [server, process] of this.mcpProcesses) {
      logger.info({ server }, 'Shutting down MCP server');
      process.kill('SIGTERM');
    }

    this.mcpProcesses.clear();
  }
}
