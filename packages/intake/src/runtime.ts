import { Pool } from 'pg';
import { pino } from 'pino';
import { z } from 'zod';
import { JobStore } from './store.js';

export const log = pino();
export const pool = new Pool({
  connectionString: z.string().min(1).parse(process.env.DATABASE_URL),
  max: z.coerce.number().int().min(1).max(50).default(10).parse(process.env.POOL_SIZE),
  connectionTimeoutMillis: 3000,
  statement_timeout: 5000,
});
pool.on('error', () => log.error('Idle database connection lost'));
export const store = new JobStore(pool);
