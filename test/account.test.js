import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { createStore } from '../store.js';

test('codes expire and accounts can be deleted', async (t) => {
  let clock = 1_000_000;
  const store = await createStore();
  const server = createApp(store, () => clock);
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const post = async (path, data, token) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, { method: 'POST', body: JSON.stringify(data), headers: { Authorization: `Bearer ${token}` } });
    return { status: res.status, body: await res.json() };
  };
  const elder = (await post('/api/elder', { name: 'Anna', ownPhone: '8888888888', contactName: 'Ravi', contactPhone: '9999999999', wakeTime: '09:00', mealTime: '13:00', medTime: '14:00' })).body;
  clock += 25 * 3600_000;
  assert.equal((await post('/api/guardian', { code: elder.code })).status, 404);
  const { code } = (await post('/api/code', {}, elder.token)).body;
  assert.equal((await post('/api/guardian', { code })).status, 200);
  await post('/api/delete', {}, elder.token);
  assert.deepEqual(store.homes, {});
});

test('guardian login expires and request floods are stopped', async (t) => {
  let clock = 1_000_000;
  const server = createApp(await createStore(), () => clock);
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const call = (path, data, token) => fetch(`http://localhost:${server.address().port}${path}`, { method: data ? 'POST' : 'GET', body: data && JSON.stringify(data), headers: { Authorization: `Bearer ${token}` } });
  const elder = await (await call('/api/elder', { name: 'Anna', ownPhone: '8888888888', contactName: 'Ravi', contactPhone: '9999999999', wakeTime: '09:00', mealTime: '13:00', medTime: '14:00' })).json();
  const son = await (await call('/api/guardian', { code: elder.code })).json();
  clock += 31 * 24 * 3600_000;
  assert.equal((await call('/api/state', null, son.token)).status, 401);
  let last;
  for (let i = 0; i < 121; i++) last = await call('/api/state', null, elder.token);
  assert.equal(last.status, 429);
});
