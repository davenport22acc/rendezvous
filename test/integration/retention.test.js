import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStore } from '../../src/store/fileStore.js';
import { Service } from '../../src/domain/service.js';
import { base } from '../helpers.js';

test('retention: busy data scrubbed after 30 days, plan deleted after 180 days', async () => {
  let now = Date.parse('2026-10-05T10:00:00Z');
  const store = new MemoryStore();
  const svc = new Service({ store, baseUrl: 'http://x', now: () => now });
  const r = await svc.create(base());
  await svc.submitConstraints(r.links.coordinationId, r.token, { busyDates: ['2026-11-10'], busy: [{ start: '2026-11-11T10:00:00Z', end: '2026-11-11T12:00:00Z' }], budgetMaxPerPerson: 500 });
  now = Date.parse('2026-12-10T00:00:00Z'); // 18 days after window end
  assert.deepEqual(await svc.purge(), { scrubbed: 0, deleted: 0 });
  now = Date.parse('2026-12-24T00:00:00Z'); // > 30 days
  assert.deepEqual(await svc.purge(), { scrubbed: 1, deleted: 0 });
  const c = await store.get(r.links.coordinationId);
  assert.deepEqual(c.participants[0].constraints.busy, []);
  assert.deepEqual(c.participants[0].constraints.busyDates, []);
  assert.equal(c.participants[0].constraints.budgetMaxPerPerson, 500);
  now = Date.parse('2027-06-01T00:00:00Z'); // > 180 days
  assert.deepEqual(await svc.purge(), { scrubbed: 0, deleted: 1 });
  assert.equal(await store.get(r.links.coordinationId), null);
});
