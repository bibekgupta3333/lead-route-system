import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { LeadInput, Job, Store } from '@leadroute/intake/contract';

const apiKey = 'test-only-credential-0123456789abcdef';
const key = '3d445671-d547-4ef6-bd81-a8cfaae920ef';
const job: Job = {
  id: 'fb18a0c8-7e34-4429-aa11-af88a658db4c',
  status: 'pending',
  salesforceId: null,
};
const path = '/v1/leads/' + job.id;
const lead: LeadInput = {
  lastName: 'Example',
  email: 'synthetic@example.com',
  company: 'Demo Company',
  country: 'USA',
};

function fixture(overrides: Partial<Pick<Store, 'ready' | 'get' | 'submit'>> = {}) {
  const calls: [string, LeadInput][] = [];
  const reads: string[] = [];
  const app = createApp({
    apiKey,
    store: {
      async ready() {
        return true;
      },
      async submit(idempotencyKey, input) {
        calls.push([idempotencyKey, input]);
        return { ...job, payload: input };
      },
      async get(id) {
        reads.push(id);
        return { ...job, payload: lead };
      },
      ...overrides,
    },
  });
  const client = request(app);
  const post = () =>
    client.post('/v1/leads').auth(apiKey, { type: 'bearer' }).set('Idempotency-Key', key);
  const get = (url = path) => client.get(url).auth(apiKey, { type: 'bearer' });
  return { calls, reads, client, post, get };
}

function assertSafeError(body: unknown) {
  assert.ok(body && typeof body === 'object' && 'error' in body);
  assert.deepEqual(Object.keys(body), ['error']);
  assert.ok(typeof body.error === 'string' && body.error.trim().length > 0);
  for (const sensitive of [apiKey, lead.email, lead.company, 'raw upstream detail']) {
    assert.ok(!body.error.includes(sensitive));
  }
}

test('liveness does not require a working database, readiness does', async () => {
  const { client } = fixture();
  await client.get('/ready').expect(200, { status: 'ok' });
  for (const ready of [
    async () => false,
    async () => {
      throw new Error(apiKey);
    },
  ]) {
    const offline = fixture({ ready }).client;
    await offline.get('/health').expect(200, { status: 'ok' });
    await offline.get('/ready').expect(503, { status: 'unavailable' });
  }
});

test('accepts normalized input and exposes only the public job on creation and lookup', async () => {
  const { calls, post, get, reads } = fixture();
  const padded = Object.fromEntries(Object.entries(lead).map(([k, v]) => [k, ' ' + v + ' ']));
  await post()
    .set('Idempotency-Key', key.toUpperCase())
    .send(padded)
    .expect('Location', path)
    .expect(202, job);
  await get().expect('Cache-Control', 'no-store').expect(200, job);
  assert.deepEqual(calls, [[key, lead]]);
  assert.deepEqual(reads, [job.id]);
});

test('surfaces previously delivered jobs on replay and rejects key conflicts', async () => {
  const delivered: Job = { ...job, status: 'delivered', salesforceId: '00Q000000000001EAA' };
  const { post } = fixture({
    submit: async (_, input) => (input.email === lead.email ? delivered : null),
  });
  await post().send(lead).expect(202, delivered);
  assertSafeError(
    (
      await post()
        .send({ ...lead, email: 'other@example.com' })
        .expect(409)
    ).body,
  );
});

test('requires a UUID idempotency key before submission', async () => {
  const { post, calls } = fixture();
  await post().unset('Idempotency-Key').send(lead).expect(400);
  await post().set('Idempotency-Key', 'invalid').send(lead).expect(400);
  assert.deepEqual(calls, []);
});

test('missing and malformed IDs both return a safe 404', async () => {
  const { get } = fixture({ get: async () => null });
  await get().expect(404, { error: 'not_found' });
  await get('/v1/leads/invalid').expect(404, { error: 'not_found' });
});

test('authenticates reads and writes before parsing JSON', async () => {
  const { calls, reads, client } = fixture();
  for (const auth of [undefined, 'Bearer wrong', 'Basic ' + apiKey]) {
    const write = client.post('/v1/leads');
    const read = client.get(path);
    if (auth) {
      write.set('Authorization', auth);
      read.set('Authorization', auth);
    }
    assertSafeError((await write.type('json').send('{').expect(401)).body);
    assertSafeError((await read.expect(401)).body);
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(reads, []);
});

test('rejects invalid fields and attempted ownership overrides', async () => {
  const { calls, post } = fixture();
  for (const payload of [
    {},
    { ...lead, lastName: '   ' },
    { ...lead, company: 42 },
    { ...lead, email: 'invalid' },
    { ...lead, country: null },
    { ...lead, OwnerId: '005000000000001' },
  ]) {
    assertSafeError((await post().send(payload).expect(400)).body);
  }
  assert.deepEqual(calls, []);
});

test('handles malformed, oversized and non-JSON bodies without leaking input', async () => {
  const { calls, post } = fixture();
  const malformed = JSON.stringify(lead).slice(0, -1);
  assertSafeError((await post().type('json').send(malformed).expect(400)).body);
  assertSafeError(
    (
      await post()
        .send({ ...lead, company: 'x'.repeat(16384) })
        .expect(413)
    ).body,
  );
  assertSafeError((await post().type('text').send(JSON.stringify(lead)).expect(415)).body);
  assert.deepEqual(calls, []);
});

test('sanitizes database failures on both endpoints', async () => {
  const fail = async () => {
    throw new Error('raw upstream detail ' + lead.email + ' ' + apiKey);
  };
  const { get, post } = fixture({ submit: fail, get: fail });
  assertSafeError((await post().send(lead).expect(500)).body);
  assertSafeError((await get().expect(500)).body);
});
