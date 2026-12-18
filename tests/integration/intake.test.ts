import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Pool } from 'pg';
import request from 'supertest';
import { createApp } from '@leadroute/api';
import { Delivery } from '@leadroute/worker/delivery';
import { SalesforceGateway } from '@leadroute/worker/salesforce';
import { JobStore } from '@leadroute/intake/store';

const connectionString = process.env.TEST_DATABASE_URL;

test(
  'PostgreSQL job deduplication, claims, recovery and erasure',
  {
    skip: !connectionString && 'Set TEST_DATABASE_URL to run PostgreSQL integration tests',
  },
  async () => {
    const schema = 'lr_' + randomUUID().replaceAll('-', '');
    const pool = new Pool({ connectionString, options: '-c search_path=' + schema });
    const store = new JobStore(pool);
    try {
      await pool.query('CREATE SCHEMA ' + schema);
      assert.equal(await store.ready(), false);
      await pool.query(
        await readFile(new URL(import.meta.resolve('@leadroute/intake/migration')), 'utf8'),
      );
      assert.equal(await store.ready(), true);
      const input = {
        lastName: 'Sample',
        email: 'sample@example.invalid',
        country: 'UK',
        company: 'Demo',
      };
      const [job, replay] = await Promise.all([
        store.submit('key', input),
        store.submit('key', {
          company: input.company,
          country: input.country,
          email: input.email,
          lastName: input.lastName,
        }),
      ]);
      assert.ok(job);
      assert.equal(job.status, 'pending');
      assert.deepEqual(job, replay);
      assert.equal(await store.submit('key', { ...input, country: 'USA' }), null);
      assert.equal(await store.get(randomUUID()), null);

      const claims = await Promise.all([store.claim(), store.claim()]);
      assert.deepEqual(claims.filter(Boolean), [{ id: job.id, input, attempt: 1 }]);
      await store.finish(job.id, 1, 'pending');
      assert.equal(await store.claim(), null);
      const expire = () =>
        pool.query('UPDATE lead_jobs SET available_at = now() WHERE id = $1', [job.id]);
      await expire();
      assert.equal((await store.claim())?.attempt, 2);
      await expire();
      assert.equal((await store.claim())?.attempt, 3);
      await store.finish(job.id, 2, 'failed');
      assert.equal((await store.get(job.id))?.status, 'processing');

      const salesforceId = '00Q000000000001AAA';
      await store.finish(job.id, 3, 'delivered', salesforceId);
      assert.deepEqual(await store.submit('key', input), {
        id: job.id,
        status: 'delivered',
        salesforceId,
      });
      const second = await store.submit('another-key', input);
      assert.ok(second);
      assert.equal((await store.claim())?.id, second.id);
      await store.finish(second.id, 1, 'failed');
      assert.equal((await store.get(second.id))?.status, 'failed');
      assert.equal(
        (await pool.query('SELECT id FROM lead_jobs WHERE payload IS NOT NULL')).rowCount,
        0,
      );
      assert.equal(await store.claim(), null);

      const apiKey = randomUUID();
      const client = request(createApp({ store, apiKey }));
      const key = randomUUID();
      const submit = () =>
        client
          .post('/v1/leads')
          .auth(apiKey, { type: 'bearer' })
          .set('Idempotency-Key', key)
          .send(input)
          .expect(202);
      const accepted = await submit();
      const location = accepted.headers.location;
      assert.ok(location);
      const gateway = new SalesforceGateway(
        'https://demo.my.salesforce.com',
        'token',
        async (_, init) => {
          assert.equal(JSON.parse(String(init?.body)).Intake_Id__c, accepted.body.id);
          return Response.json({ id: salesforceId, success: true }, { status: 201 });
        },
      );
      await new Delivery(store, gateway).runOne();
      const expected = { id: accepted.body.id, status: 'delivered', salesforceId };
      await client.get(location).auth(apiKey, { type: 'bearer' }).expect(200, expected);
      assert.deepEqual((await submit()).body, expected);
      assert.equal(await store.claim(), null);
    } finally {
      try {
        await pool.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      } finally {
        await pool.end();
      }
    }
  },
);
