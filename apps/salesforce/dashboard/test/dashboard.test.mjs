import assert from 'node:assert/strict';
import test from 'node:test';
import { assignmentRow } from '../../force-app/main/default/lwc/leadDashboard/dashboardModel.js';

test('maps a queue owner and status without mutating the lead', () => {
  const record = Object.freeze({
    Id: '1',
    Company: 'Example',
    Owner: { Name: 'Default Sales' },
    Routing_Status__c: 'Queued',
  });
  const { id, company, owner, status, badge } = assignmentRow(record);
  assert.deepEqual(
    { id, company, owner, status, badge },
    {
      id: '1',
      company: 'Example',
      owner: 'Default Sales',
      status: 'Queued',
      badge: 'badge queued',
    },
  );
});

test('handles leads predating routing without inventing an assignment', () => {
  const row = assignmentRow({ Id: '2', Company: 'Example' });
  assert.equal(row.owner, 'Unavailable');
  assert.equal(row.status, 'Unclassified');
  assert.equal(row.badge, 'badge neutral');
});

test('unknown status values cannot supply class names', () => {
  assert.equal(assignmentRow({ Routing_Status__c: 'foo matched' }).badge, 'badge neutral');
});
