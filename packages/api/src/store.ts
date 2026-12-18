import { createHash, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { Job, LeadInput, Store } from './contract.js';

const digest = (value: string) => createHash('sha256').update(value).digest();
const publicColumns = 'id, status, salesforce_id AS "salesforceId"';

export class JobStore implements Store {
  constructor(private readonly pool: Pool) {}

  async submit(key: string, input: LeadInput): Promise<Job | null> {
    const payload = JSON.stringify(input, Object.keys(input).sort());
    // Compare the digest under the unique index lock, even after the payload is erased.
    const { rows } = await this.pool.query<Job>(
      `INSERT INTO lead_jobs (id, key_hash, payload_hash, payload)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key_hash) DO UPDATE SET key_hash = EXCLUDED.key_hash
       WHERE lead_jobs.payload_hash = EXCLUDED.payload_hash
       RETURNING ${publicColumns}`,
      [randomUUID(), digest(key), digest(payload), payload],
    );
    return rows[0] ?? null;
  }

  async get(id: string): Promise<Job | null> {
    const { rows } = await this.pool.query<Job>(
      `SELECT ${publicColumns} FROM lead_jobs WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async claim(): Promise<{ id: string; input: LeadInput; attempt: number } | null> {
    const { rows } = await this.pool.query<{ id: string; input: LeadInput; attempt: number }>(
      `UPDATE lead_jobs
       SET status = 'processing', attempt = attempt + 1, available_at = now() + interval '60 seconds'
       WHERE id = (
         SELECT id FROM lead_jobs
         WHERE status IN ('pending', 'processing') AND available_at <= now()
         ORDER BY available_at, id
         LIMIT 1 FOR UPDATE SKIP LOCKED
       )
       RETURNING id, payload AS input, attempt`,
    );
    return rows[0] ?? null;
  }

  async finish(
    id: string,
    attempt: number,
    state: 'delivered' | 'failed' | 'pending',
    salesforceId?: string,
  ): Promise<void> {
    // A worker that lost its lease cannot overwrite a subsequent worker's result.
    await this.pool.query(
      `UPDATE lead_jobs
       SET status = $3, salesforce_id = $4,
           payload = CASE WHEN $3 = 'pending' THEN payload ELSE NULL END,
           available_at = now() + interval '1 second' * least(300, 5 * power(2, least(attempt - 1, 6)))
       WHERE id = $1 AND attempt = $2 AND status = 'processing'`,
      [id, attempt, state, salesforceId ?? null],
    );
  }

  async ready(): Promise<boolean> {
    try {
      await this.pool.query('SELECT id FROM lead_jobs LIMIT 0');
      return true;
    } catch {
      return false;
    }
  }
}
