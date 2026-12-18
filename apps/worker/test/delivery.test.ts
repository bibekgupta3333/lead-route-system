import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Delivery } from '../src/delivery.js';
import { GatewayError } from '../src/salesforce.js';

const input = { company: 'Example', lastName: 'Doe', email: 'test@example.com', country: 'USA' };
const id = '997332fd-91c7-42fd-92f5-233dbb0b69f0';
for (const [code, attempt, state] of [
  [401, 6, 'pending'],
  [201, 1, 'delivered'],
  [409, 1, 'failed'],
  [422, 1, 'failed'],
  [503, 2, 'pending'],
  [504, 6, 'pending'],
] as const) {
  test('delivery ' + code + ' on attempt ' + attempt + ' becomes ' + state, async () => {
    const calls: unknown[][] = [];
    const delivery = new Delivery(
      {
        claim: async () => ({ id, input, attempt }),
        finish: async (...args) => {
          calls.push(args);
        },
      },
      {
        createLead: async (lead, externalId) => {
          assert.equal(externalId, id);
          assert.equal(lead, input);
          if (code !== 201) throw new GatewayError(code);
          return '00Q000000000001EAA';
        },
      },
    );
    await delivery.runOne();
    assert.deepEqual(calls, [
      [id, attempt, state, ...(code === 201 ? ['00Q000000000001EAA'] : [])],
    ]);
  });
}
