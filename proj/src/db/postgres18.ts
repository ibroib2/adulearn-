/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * PostgreSQL 18 Enterprise Client & Throttled Connection Pool
 * Tailored for Google Cloud Run (Node.js/Remix/Express) and Cloud SQL
 * 
 * High-Throughput Scaling Architecture:
 * - 5,000 active concurrent students distributed across up to 100 horizontal Cloud Run containers.
 * - Each container is strictly throttled to max 2-3 database connections.
 * - 100 containers * 3 connections = 300 maximum DB connections (well within Cloud SQL 500-1000 limit).
 * - Fast acquire timeout (2000ms) prevents container thread pool exhaustion.
 */

import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

// Parse database URL or environment parameters
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;

// Parse pool limits from environment with Cloud Run optimized defaults
const maxConnections = parseInt(process.env.DB_POOL_MAX || '3', 10);
const idleTimeoutMillis = parseInt(process.env.DB_IDLE_TIMEOUT_MS || '10000', 10); // 10s idle
const connectionTimeoutMillis = parseInt(process.env.DB_CONNECTION_TIMEOUT_MS || '2000', 10); // 2s acquire

// SSL Configuration: Required for Google Cloud SQL public IP / VPC connections
const isProduction = process.env.NODE_ENV === 'production';
const sslConfig = process.env.DB_SSL === 'true' || isProduction 
  ? { rejectUnauthorized: false } 
  : false;

// Global singleton declaration to preserve connection pool across HMR & container restarts
declare global {
  // eslint-disable-next-line no-var
  var __postgres18Pool: Pool | undefined;
}

export function createPostgres18Pool(): Pool {
  if (global.__postgres18Pool) {
    return global.__postgres18Pool;
  }

  const pool = new Pool({
    connectionString,
    max: maxConnections,
    min: 0, // Scale to zero idle connections when containers are cool
    idleTimeoutMillis,
    connectionTimeoutMillis,
    ssl: sslConfig,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    application_name: `adulearn-lms-cloudrun-${process.env.K_REVISION || 'dev'}`,
  });

  // Pool error monitoring (prevents uncaught container crashes on transient network blips)
  pool.on('error', (err: Error) => {
    console.error('[PostgreSQL 18 Pool] Unexpected background connection error:', err.message);
  });

  pool.on('connect', () => {
    // Optional debug log
    if (process.env.DEBUG_DB === 'true') {
      console.log(`[PostgreSQL 18 Pool] Active client acquired (Pool size: ${pool.totalCount}/${maxConnections})`);
    }
  });

  if (isProduction || process.env.NODE_ENV === 'development') {
    global.__postgres18Pool = pool;
  }

  return pool;
}

export const pg18 = createPostgres18Pool();

/**
 * Executes a parameterized query using an automatically recycled client.
 */
export async function query<T extends QueryResultRow = any>(
  text: string, 
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  try {
    const res = await pg18.query<T>(text, params);
    const duration = Date.now() - start;
    if (process.env.DEBUG_DB === 'true' && duration > 50) {
      console.warn(`[PostgreSQL 18 Slow Query] ${duration}ms: ${text.slice(0, 100)}`);
    }
    return res;
  } catch (err: any) {
    console.error('[PostgreSQL 18 Query Error]', { text, error: err.message });
    throw err;
  }
}

/**
 * Acquires a dedicated client for multi-statement atomic transactions.
 */
export async function transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pg18.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * Health check function for Cloud Run liveness/readiness probes (/healthz).
 */
export async function checkPostgres18Health(): Promise<{ healthy: boolean; latencyMs: number; pool: any; error?: string }> {
  const start = Date.now();
  try {
    const result = await pg18.query('SELECT 1 AS alive, version() AS version, NOW() AS server_time');
    const latencyMs = Date.now() - start;
    return {
      healthy: result.rowCount === 1,
      latencyMs,
      pool: {
        total: pg18.totalCount,
        idle: pg18.idleCount,
        waiting: pg18.waitingCount,
        maxThrottled: maxConnections
      }
    };
  } catch (err: any) {
    return {
      healthy: false,
      latencyMs: Date.now() - start,
      pool: {
        total: pg18.totalCount,
        idle: pg18.idleCount,
        waiting: pg18.waitingCount,
        maxThrottled: maxConnections
      },
      error: err.message
    };
  }
}

/**
 * Graceful shutdown for Cloud Run SIGTERM handling.
 */
export async function closePostgres18Pool(): Promise<void> {
  if (global.__postgres18Pool) {
    console.log('[PostgreSQL 18] Gracefully draining connection pool before container shutdown...');
    await global.__postgres18Pool.end();
    global.__postgres18Pool = undefined;
    console.log('[PostgreSQL 18] Pool closed successfully.');
  }
}

// Attach SIGTERM handler for graceful Google Cloud Run container termination
if (typeof process !== 'undefined') {
  process.on('SIGTERM', async () => {
    try {
      await closePostgres18Pool();
    } catch (err) {
      console.error('[PostgreSQL 18] Error closing pool on SIGTERM:', err);
    }
  });
}
