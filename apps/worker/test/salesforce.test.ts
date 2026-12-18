import assert from 'node:assert/strict';
import test from 'node:test';
import { GatewayError, SalesforceGateway } from '../src/salesforce.js';

const origin = 'https://demo--test.sandbox.my.salesforce.com';
const input = { lastName: 'Jones', company: 'Example', email: 'j@example.invalid', country: 'USA' };
const jobId = 'b54b0c8c-a393-4ad7-b022-dbd21da441b5';
const id = '00Q000000000001AAA';

test('allows only a Salesforce My Domain HTTPS origin and nonempty token', () => {
  for (const url of [
    'http://org.my.salesforce.com',
    'https://org.my.salesforce.com.example.org',
    origin + '/path',
    origin + '?arg',
    'https://user:pass@org.my.salesforce.com',
  ]) {
    assert.throws(() => new SalesforceGateway(url, 'token'));
  }
  assert.throws(() => new SalesforceGateway(origin, ' '));
});

test('creates exactly one lead with only the permitted fields and preserves Apex ownership', async () => {
  const gateway = new SalesforceGateway(origin + '/', 'token', async (url, init) => {
    assert.equal(url, origin + '/services/data/v64.0/sobjects/Lead');
    assert.equal(init?.method, 'POST');
    assert.equal(init?.redirect, 'error');
    assert.ok(init?.signal instanceof AbortSignal);
    const headers = new Headers(init.headers);
    assert.equal(headers.get('Authorization'), 'Bearer token');
    assert.equal(headers.get('Content-Type'), 'application/json');
    assert.equal(headers.get('Sforce-Auto-Assign'), 'FALSE');
    assert.deepEqual(JSON.parse(String(init.body)), {
      Intake_Id__c: jobId,
      LastName: input.lastName,
      Company: input.company,
      Email: input.email,
      Country: input.country,
    });
    return Response.json({ id, success: true, errors: [] }, { status: 201 });
  });
  const extra = { ...input, OwnerId: 'fake' };
  assert.equal(await gateway.createLead(extra, jobId), id);
});

for (const [name, status, reply] of [
  ['duplicate', 409, () => Response.json([{ errorCode: 'DUPLICATES_DETECTED' }], { status: 400 })],
  [
    'validation',
    422,
    () =>
      Response.json([{ errorCode: 'FIELD_CUSTOM_VALIDATION_EXCEPTION', message: input.email }], {
        status: 400,
      }),
  ],
  ['quota', 503, () => Response.json([{ errorCode: 'REQUEST_LIMIT_EXCEEDED' }], { status: 403 })],
  [
    'expired token',
    401,
    () => Response.json([{ errorCode: 'INVALID_SESSION_ID' }], { status: 401 }),
  ],
  ['unexpected HTML', 502, () => new Response('<html/>', { status: 201 })],
  [
    'non-lead ID',
    502,
    () => Response.json({ id: '001000000000001AAA', success: true }, { status: 201 }),
  ],
  ['failed insert', 502, () => Response.json({ id, success: false }, { status: 201 })],
  [
    'timeout',
    504,
    () => {
      throw new DOMException(input.email, 'TimeoutError');
    },
  ],
  [
    'network failure',
    502,
    () => {
      throw new Error(input.email);
    },
  ],
] as const) {
  test('sanitizes ' + name + ' without retrying', async () => {
    let calls = 0;
    const gateway = new SalesforceGateway(origin, 'token', async () => {
      calls++;
      return reply();
    });
    await assert.rejects(gateway.createLead(input, jobId), (error: unknown) => {
      assert.ok(error instanceof GatewayError);
      assert.equal(error.status, status);
      assert.equal(error.message, 'Salesforce lead creation failed');
      assert.equal(error.cause, undefined);
      return true;
    });
    assert.equal(calls, 1);
  });
}

test('recovers a committed insert by job UUID without changing the existing lead', async () => {
  const methods: string[] = [];
  const gateway = new SalesforceGateway(origin, 'token', async (url, init) => {
    methods.push(init?.method ?? '');
    if (init?.method === 'POST')
      return Response.json([{ errorCode: 'DUPLICATE_VALUE' }], { status: 400 });
    assert.equal(
      url,
      origin + '/services/data/v64.0/sobjects/Lead/Intake_Id__c/' + jobId + '?fields=Id',
    );
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer token');
    assert.equal(init?.redirect, 'error');
    assert.equal(init.body, undefined);
    return Response.json({ Id: id });
  });
  assert.equal(await gateway.createLead(input, jobId), id);
  assert.deepEqual(methods, ['POST', 'GET']);
});

for (const [status, expected] of [
  [404, 409],
  [200, 502],
  [503, 503],
] as const) {
  test('rejects unresolved duplicate after lookup HTTP ' + status, async () => {
    const gateway = new SalesforceGateway(origin, 'token', async (_, init) =>
      init?.method === 'POST'
        ? Response.json([{ errorCode: 'DUPLICATE_VALUE' }], { status: 400 })
        : Response.json({ Id: 'not-a-lead' }, { status }),
    );
    await assert.rejects(gateway.createLead(input, jobId), { status: expected });
  });
}

test('rejects a malformed job id before sending the lead', async () => {
  const gateway = new SalesforceGateway(origin, 'token', async () => {
    throw new Error('unexpected call');
  });
  await assert.rejects(gateway.createLead(input, '../bad'), { status: 422 });
});
