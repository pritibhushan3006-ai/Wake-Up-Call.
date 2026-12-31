import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { createStore } from '../store.js';
import { alerts, ALARM_LIMIT, OFFLINE_AFTER } from '../public/rules.js';

const profile = { name: 'Anna', ownPhone: '8888888888', contactName: 'Ravi', contactPhone: '9999999999', wakeTime: '09:00', mealTime: '13:00', medTime: '14:00' };

async function start(t) {
  const server = createApp(await createStore());
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}`;
  return async (path, data, token) => {
    const res = await fetch(url + path, { method: data ? 'POST' : 'GET', body: data && JSON.stringify(data), headers: token ? { Authorization: `Bearer ${token}` } : {} });
    const type = res.headers.get('content-type');
    return { status: res.status, headers: res.headers, body: type.includes('json') ? await res.json() : await res.text() };
  };
}

test('pairing, alarm and wake-up flow', async (t) => {
  const call = await start(t);
  const elder = (await call('/api/elder', profile)).body;
  const son = (await call('/api/guardian', { code: elder.code.toLowerCase() })).body;
  assert.equal((await call('/api/alarm', {}, son.token)).status, 200);
  assert.ok((await call('/api/state', null, elder.token)).body.alarmAt);
  await call('/api/event', { type: 'awake' }, elder.token);
  const state = (await call('/api/state', null, son.token)).body;
  assert.equal(state.alarmAt, 0);
  assert.equal(state.events[0].type, 'awake');
});

test('blocks strangers, wrong roles and bad input', async (t) => {
  const call = await start(t);
  const elder = (await call('/api/elder', profile)).body;
  assert.equal((await call('/api/state')).status, 401);
  assert.equal((await call('/api/alarm', {}, elder.token)).status, 403);
  assert.equal((await call('/api/guardian', { code: '__proto_' })).status, 404);
  assert.equal((await call('/api/elder', { ...profile, contactPhone: 'x' })).status, 400);
  assert.equal((await call('/api/elder', { name: 'a'.repeat(5000) })).status, 413);
});

test('limits code guessing', async (t) => {
  const call = await start(t);
  let last;
  for (let i = 0; i < 11; i++) last = await call('/api/guardian', { code: 'AAAAAAAA' });
  assert.equal(last.status, 429);
});

test('serves the page with security headers', async (t) => {
  const call = await start(t);
  for (const path of ['/', '/main.js', '/rules.js', '/style.css']) assert.equal((await call(path)).status, 200);
  assert.match((await call('/')).headers.get('content-security-policy'), /default-src 'self'/);
});

test('alert rules', () => {
  const now = new Date(2026, 11, 31, 11, 0).getTime();
  const state = { profile, events: [], alarmAt: now - ALARM_LIMIT, lastSeen: now - OFFLINE_AFTER - 1 };
  assert.deepEqual(alerts(state, now), ['noAnswer', 'offline', 'notAwake']);
  assert.deepEqual(alerts({ profile, events: [{ type: 'awake', at: now }], alarmAt: 0, lastSeen: now }, now), []);
});

test('one visitor hitting the limit does not block another', async (t) => {
  const server = createApp(await createStore());
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const join = (ip) => fetch(`http://localhost:${server.address().port}/api/guardian`, { method: 'POST', body: '{"code":"AAAAAAAA"}', headers: { 'x-forwarded-for': ip } });
  for (let i = 0; i < 11; i++) await join('1.1.1.1');
  assert.equal((await join('1.1.1.1')).status, 429);
  assert.equal((await join('2.2.2.2')).status, 404);
});
