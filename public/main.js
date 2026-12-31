import { alerts } from './rules.js';
import { TEXT } from './text.js';

const $ = (id) => document.getElementById(id);
const load = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { $('msg').textContent = 'This phone cannot save the login'; } };
let token = load('token'), role = load('role'), audio, timer, drawn = '';
$('lang').value = load('lang') || 'mr';
document.documentElement.lang = $('lang').value;
const t = (k) => TEXT[$('lang').value][k];

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}
const button = (label, onclick, className = '') => el('button', { type: 'button', textContent: label, onclick, className });
const show = (...nodes) => $('main').replaceChildren(...nodes);

async function api(path, data) {
  const res = await fetch(path, {
    method: data ? 'POST' : 'GET', body: data && JSON.stringify(data),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const out = await res.json();
  if (res.status === 401) {
    try { localStorage.clear(); } catch { /* nothing was stored */ }
    location.reload();
  }
  if (!res.ok) throw new Error(out.error);
  return out;
}
const guard = (fn) => async (...args) => {
  try { $('msg').textContent = ''; await fn(...args); } catch (e) { $('msg').textContent = e.message; }
};

function speak(words) {
  if (!$('voice').checked || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(words);
  u.lang = `${$('lang').value}-IN`;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function beep() {
  if (!audio) return;
  const osc = audio.createOscillator();
  osc.connect(audio.destination);
  osc.frequency.value = 880;
  osc.start();
  osc.stop(audio.currentTime + 0.8);
}

function welcome() {
  show(button(t('elder'), signup, 'big'), button(t('guardian'), join));
}
function form(fields, path, who) {
  const inputs = fields.map(([name, type]) => el('label', {}, t(name), el('input', { name, type, required: true })));
  const node = el('form', {}, ...inputs, el('button', { textContent: t('save') }));
  node.onsubmit = guard(async (e) => {
    e.preventDefault();
    const out = await api(path, Object.fromEntries(new FormData(node)));
    token = out.token; role = who;
    keep('token', token); keep('role', role);
    if (out.code) keep('code', out.code);
    begin();
  });
  show(node);
}
const signup = () => form([['name', 'text'], ['ownPhone', 'tel'], ['contactName', 'text'], ['contactPhone', 'tel'], ['wakeTime', 'time'], ['mealTime', 'time'], ['medTime', 'time']], '/api/elder', 'elder');
const join = () => form([['code', 'text']], '/api/guardian', 'guardian');

function begin() {
  if (role === 'guardian') return refresh();
  // Browsers allow sound only after one tap.
  show(button(t('start'), () => { audio = new AudioContext(); refresh(); }, 'big'));
}

const spoken = new Set();
function remind(state) {
  const now = new Date();
  const clock = now.toTimeString().slice(0, 5);
  for (const [at, words] of [[state.profile.wakeTime, 'wake'], [state.profile.mealTime, 'meal'], [state.profile.medTime, 'med']]) {
    const key = `${now.toDateString()} ${words}`;
    if (at === clock && !spoken.has(key)) { spoken.add(key); beep(); speak(t(words)); }
  }
  if (state.alarmAt) { beep(); speak(t('wake')); }
}

const refresh = guard(async () => {
  clearTimeout(timer);
  timer = setTimeout(refresh, 5000);
  let state;
  try {
    state = await api('/api/state');
    keep('last', JSON.stringify(state));
  } catch (error) {
    // Offline: the grandparent still gets the daily reminders.
    if (role === 'elder' && load('last')) remind({ ...JSON.parse(load('last')), alarmAt: 0 });
    if (role === 'guardian' && load('last')) {
      const { name, ownPhone } = JSON.parse(load('last')).profile;
      show(el('a', { className: 'call', href: `tel:${ownPhone}`, textContent: `${t('call')} ${name}` }));
      drawn = '';
    }
    throw error;
  }
  if (role === 'elder') remind(state);
  const warnings = role === 'guardian' ? alerts(state) : [];
  // Redraw only on change, so buttons keep focus and screen readers stay calm.
  const view = JSON.stringify([warnings, state.events, state.alarmAt, state.guardians, $('lang').value]);
  if (view === drawn) return;
  drawn = view;
  const { contactName, contactPhone, name } = state.profile;
  const call = el('a', { className: 'call', href: `tel:${contactPhone}`, textContent: `${t('call')} ${contactName}` });
  const log = el('ul', {}, ...state.events.slice(-6).reverse().map((e) => el('li', { textContent: `${name}: ${t(e.type)}, ${new Date(e.at).toLocaleString()}` })));
  if (role === 'guardian') showGuardian(state.profile, warnings, call, log);
  else showElder(state, call);
});

function showGuardian({ name, ownPhone }, warnings, call, log) {
  // A normal call rings a locked phone, even without internet.
  const ring = el('a', { className: 'call', href: `tel:${ownPhone}`, textContent: `${t('call')} ${name}` });
  show(el('h2', { textContent: name }), ...warnings.map((w) => el('p', { className: 'warn', textContent: t(w) })), button(t('alarm'), guard(async () => { await api('/api/alarm', {}); refresh(); }), 'big'), ring, call, log, remove());
}

const remove = () => button(t('remove'), guard(async () => {
  if (!window.confirm(t('sure'))) return;
  await api('/api/delete', {});
  try { localStorage.clear(); } catch { /* nothing was stored */ }
  location.reload();
}));

function showElder(state, call) {
  const act = (type, cls) => button(t(type), guard(async () => { await api('/api/event', { type }); speak(t('done')); await refresh(); }), cls);
  show(
    ...(state.alarmAt ? [el('p', { className: 'warn', textContent: t('wake') })] : []),
    act('awake', state.alarmAt ? 'big urgent' : 'big'), act('ate', 'big'), act('medicine', 'big'), call,
    ...(state.guardians ? [] : [el('p', { textContent: 'Give this code only to your family:' }), el('p', { className: 'code', textContent: load('code') }), button(t('newCode'), guard(async () => { keep('code', (await api('/api/code', {})).code); drawn = ''; await refresh(); }))]),
    remove(),
  );
}

$('lang').onchange = () => { keep('lang', $('lang').value); document.documentElement.lang = $('lang').value; drawn = ''; if (!token) welcome(); else if (role === 'guardian' || audio) refresh(); else begin(); };
navigator.serviceWorker?.register('/sw.js');
if (token) begin(); else welcome();
