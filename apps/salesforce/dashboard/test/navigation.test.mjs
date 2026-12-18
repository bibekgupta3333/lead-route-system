import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { apex } from './lightning.mjs';

// Resolve platform imports while loading the real compiled component and model.
const mockUrl = new URL('./lightning.mjs', import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'lwc' || specifier === 'lightning/navigation')
      return { url: mockUrl, shortCircuit: true };
    if (specifier === './dashboardModel') return next('./dashboardModel.js', context);
    for (const method of ['getDashboard', 'getPage']) {
      if (specifier === '@salesforce/apex/LeadRoutingController.' + method) {
        const source = `export { ${method} as default } from '${mockUrl}'`;
        return { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
});
const { default: Dashboard } =
  await import('../../force-app/main/default/lwc/leadDashboard/leadDashboard.js');
hooks.deregister();

const lead = (Id, Routing_Status__c) => ({
  Id,
  Name: 'Example Lead',
  Company: 'Example',
  Country: 'Canada',
  OwnerId: '005000000000001AAA',
  Owner: { Name: 'Rep' },
  Routing_Status__c,
  CreatedDate: '2026-12-01T12:00:00Z',
});
const first = lead('00Q000000000001EAA', 'Matched');
const queued = {
  ...lead('00Q000000000002EAA', 'Queued'),
  OwnerId: '00G000000000001EAA',
  Owner: { Name: 'Default Sales' },
};
const later = lead('00Q000000000003EAA', 'Queued');
const metric = (filter) => ({ currentTarget: { dataset: { filter } } });

async function fixture(canCreate = true) {
  const calls = [];
  apex.getDashboard = async () => ({
    canCreate,
    total: 22,
    matched: 1,
    routed: 0,
    assigned: 1,
    duplicates: 0,
    queued: 21,
    recent: [first],
    nextCursor: 'all-next',
  });
  apex.getPage = async ({ filter, cursor }) => {
    calls.push([filter, cursor ?? null]);
    if (filter === 'Duplicate') return { recent: [], nextCursor: null };
    if (cursor) return { recent: [later], nextCursor: null };
    return { recent: [queued], nextCursor: 'queued-next' };
  };
  const dashboard = new Dashboard();
  dashboard.connectedCallback();
  await setImmediate();
  assert.equal(dashboard.rows[0].id, first.Id);
  return { dashboard, calls };
}

test('opens the selected lead and uses native create and list pages', async () => {
  const { dashboard } = await fixture();
  assert.ok(dashboard.rows[0].href.includes(first.Id));
  dashboard.openLead({ currentTarget: { dataset: { id: first.Id } }, preventDefault() {} });
  dashboard.newLead();
  dashboard.allLeads();
  const [record, create, list] = dashboard.destinations;
  assert.equal(record.type, 'standard__recordPage');
  assert.equal(record.attributes.recordId, first.Id);
  assert.equal(record.attributes.actionName, 'view');
  for (const [page, action] of [
    [create, 'new'],
    [list, 'list'],
  ]) {
    assert.equal(page.type, 'standard__objectPage');
    assert.equal(page.attributes.objectApiName, 'Lead');
    assert.equal(page.attributes.actionName, action);
  }
});

test('metric filters use their own cursor and support returning to the first page', async () => {
  const { dashboard, calls } = await fixture();
  await dashboard.selectMetric(metric('Queued'));
  assert.equal(dashboard.rows[0].id, queued.Id);
  assert.equal(dashboard.rows[0].ownerHref, undefined);
  await dashboard.nextPage();
  assert.equal(dashboard.rows[0].id, later.Id);
  await dashboard.nextPage();
  assert.deepEqual(calls, [
    ['Queued', null],
    ['Queued', 'queued-next'],
  ]);
  await dashboard.previousPage();
  assert.equal(dashboard.rows[0].id, queued.Id);
});

test('changing filter from a later page resets the cursor and clears stale rows', async () => {
  const { dashboard, calls } = await fixture();
  await dashboard.nextPage();
  await dashboard.changeFilter({ detail: { value: 'Duplicate' } });
  assert.deepEqual(calls, [
    ['All', 'all-next'],
    ['Duplicate', null],
  ]);
  assert.deepEqual(dashboard.rows, []);
  await dashboard.previousPage();
  assert.equal(calls.length, 2);
});

test('refresh retains the selected queue and resets the page', async () => {
  const { dashboard, calls } = await fixture();
  await dashboard.selectMetric(metric('Queued'));
  await dashboard.nextPage();
  assert.equal(dashboard.pageNumber, 2);
  await dashboard.refresh();
  assert.equal(dashboard.pageNumber, 1);
  assert.equal(dashboard.filter, 'Queued');
  assert.equal(dashboard.rows[0].id, queued.Id);
  assert.deepEqual(calls.at(-1), ['Queued', null]);
});

test('a failed refresh releases the loading state and allows retry', async () => {
  const { dashboard } = await fixture();
  const success = apex.getDashboard;
  apex.getDashboard = async () => {
    throw new Error('Unauthorized');
  };
  await dashboard.refresh();
  assert.equal(dashboard.loading, false);
  assert.equal(dashboard.failed, true);
  apex.getDashboard = success;
  await dashboard.refresh();
  assert.equal(dashboard.failed, false);
  assert.equal(dashboard.rows[0].id, first.Id);
});

test('viewers without create access stay on the dashboard', async () => {
  const { dashboard } = await fixture(false);
  dashboard.newLead();
  assert.deepEqual(dashboard.destinations, []);
});

test('an owner link opens the individual user record', async () => {
  const { dashboard } = await fixture();
  dashboard.openOwner({ currentTarget: { dataset: { id: first.OwnerId } }, preventDefault() {} });
  const [record] = dashboard.destinations;
  assert.equal(record.type, 'standard__recordPage');
  assert.equal(record.attributes.recordId, first.OwnerId);
  assert.equal(record.attributes.actionName, 'view');
});

test('preserves new-tab clicks and never treats queue IDs as user links', async () => {
  const { dashboard } = await fixture();
  dashboard.openLead({
    currentTarget: { dataset: { id: first.Id } },
    ctrlKey: true,
    preventDefault: assert.fail,
  });
  dashboard.openOwner({
    currentTarget: { dataset: { id: queued.OwnerId } },
    preventDefault: assert.fail,
  });
  assert.deepEqual(dashboard.destinations, []);
});

test('failed pagination preserves the selected filter, rows and cursor for retry', async () => {
  const { dashboard } = await fixture();
  await dashboard.selectMetric(metric('Queued'));
  const success = apex.getPage;
  apex.getPage = async () => {
    throw new Error('Network unavailable');
  };
  await dashboard.nextPage();
  assert.equal(dashboard.failed, true);
  assert.equal(dashboard.pageNumber, 1);
  assert.equal(dashboard.filter, 'Queued');
  assert.equal(dashboard.rows[0].id, queued.Id);
  apex.getPage = success;
  await dashboard.retry();
  assert.equal(dashboard.failed, false);
  assert.equal(dashboard.rows[0].id, later.Id);
});
