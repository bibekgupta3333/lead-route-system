import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { createApp } from '@leadroute/api';
import { JobStore } from '@leadroute/intake/store';

// Keep synthetic requests away from the real queue, even if a worker is running.
const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString, 'TEST_DATABASE_URL required');
const schema = 'bench_' + randomUUID().replaceAll('-', '');
const pool = new Pool({ connectionString, options: '-c search_path=' + schema });
const apiKey = randomUUID();
const store = new JobStore(pool);
const server = createApp({ store, apiKey }).listen(0, '127.0.0.1');
const count = 10000;
const concurrency = 100;
try {
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'http://127.0.0.1:' + address.port + '/v1/leads';
  await pool.query('CREATE SCHEMA ' + schema);
  await pool.query(
    await readFile(new URL(import.meta.resolve('@leadroute/intake/migration')), 'utf8'),
  );
  const times: number[] = [];
  const ids = new Set<string>();
  const start = performance.now();
  const runners = Array.from({ length: concurrency }, async (_, offset) => {
    for (let n = offset; n < count; n += concurrency) {
      const before = performance.now();
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + apiKey,
          'content-type': 'application/json',
          'idempotency-key': randomUUID(),
        },
        body: JSON.stringify({
          company: 'Demo',
          country: 'USA',
          lastName: 'Load',
          email: 'demo' + n + '@example.com',
        }),
        signal: AbortSignal.timeout(10000),
      });
      assert.equal(response.status, 202);
      const { id } = (await response.json()) as { id: string };
      ids.add(id);
      times.push(performance.now() - before);
    }
  });
  const results = await Promise.allSettled(runners);
  const elapsed = performance.now() - start;
  for (const r of results) if (r.status === 'rejected') throw r.reason;
  assert.equal(ids.size, count);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM lead_jobs')).rows[0].n, count);
  times.sort((a, b) => a - b);
  console.log({
    count,
    concurrency,
    perSecond: Math.round((count * 1000) / elapsed),
    p95ms: Math.ceil(times[9499]!),
    p99ms: Math.ceil(times[9899]!),
  });
} finally {
  server.close();
  try {
    await pool.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
  } finally {
    await pool.end();
  }
}
