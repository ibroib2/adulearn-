import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  // eslint-disable-next-line no-var
  var _postgresPool: Pool | undefined;
}

// Function to create or retrieve the connection pool.
export const createPool = (): Pool => {
  if (global._postgresPool) {
    return global._postgresPool;
  }

  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const max = parseInt(process.env.DB_POOL_MAX || '3', 10);
  const idleTimeoutMillis = parseInt(process.env.DB_IDLE_TIMEOUT_MS || '10000', 10);
  const connectionTimeoutMillis = parseInt(process.env.DB_CONNECTION_TIMEOUT_MS || '3000', 10);
  const isProduction = process.env.NODE_ENV === 'production';
  const ssl = (process.env.DB_SSL === 'true' || (connectionString && connectionString.includes('sslmode=require')))
    ? { rejectUnauthorized: false }
    : false;

  let poolConfig: PoolConfig;

  if (connectionString) {
    poolConfig = {
      connectionString,
      max,
      idleTimeoutMillis,
      connectionTimeoutMillis,
      ssl,
      keepAlive: true,
    };
  } else {
    poolConfig = {
      host: process.env.SQL_HOST || '127.0.0.1',
      port: parseInt(process.env.SQL_PORT || '5432', 10),
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max,
      idleTimeoutMillis,
      connectionTimeoutMillis,
      ssl,
      keepAlive: true,
    };
  }

  const pool = new Pool(poolConfig);

  // Prevent unhandled pool-level errors from crashing the application
  pool.on('error', (err) => {
    console.error('Unexpected error on idle SQL pool client:', err.message);
  });

  global._postgresPool = pool;
  return pool;
};

// Create or retrieve the pool instance.
export const pool = createPool();

// Initialize Drizzle with the pool and schema.
export const db = drizzle(pool, { schema });
export { schema };
