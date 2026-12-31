import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../store.js';

test('data survives a restart', async () => {
  const rows = new Map();
  const db = {
    collection: () => ({
      get: async () => [...rows].map(([id, value]) => ({ id, data: () => structuredClone(value) })),
      doc: (id) => ({ set: async (value) => rows.set(id, value), delete: async () => rows.delete(id) }),
    }),
  };
  const first = await createStore(db);
  first.homes.ABC = { events: [] };
  await first.save();
  const second = await createStore(db);
  assert.deepEqual(second.homes.ABC, { events: [] });
  delete second.homes.ABC;
  await second.save();
  assert.equal(rows.size, 0);
});
