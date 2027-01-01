import { createServer } from 'node:http';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const FILES = {
  '/': ['index.html', 'text/html'], '/main.js': ['main.js', 'text/javascript'],
  '/rules.js': ['rules.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/text.js': ['text.js', 'text/javascript'], '/privacy.html': ['privacy.html', 'text/html'],
  '/sw.js': ['sw.js', 'text/javascript'], '/manifest.json': ['manifest.json', 'application/manifest+json'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
    '/icon-192.png': ['icon-192.png', 'image/png'], '/icon-512.png': ['icon-512.png', 'image/png'],
    '/.well-known/assetlinks.json': ['assetlinks.json', 'application/json'],
};
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
};
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EVENTS = new Set(['awake', 'ate', 'medicine']);

const CODE_LIFE = 24 * 3600_000;
const LOGIN_LIFE = 30 * 24 * 3600_000;
const KEEP_FOR = 90 * 24 * 3600_000;

const hash = (s) => createHash('sha256').update(s).digest('hex');
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const fail = (status, message) => Object.assign(new Error(message), { status });

function text(value, max = 60) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw fail(400, 'Check the details');
  return value.trim();
}
const phone = (v) => { if (!/^\+?\d{3,15}$/.test(v)) throw fail(400, 'Check the phone number'); return v; };
const time = (v) => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw fail(400, 'Check the time'); return v; };

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) throw fail(413, 'Too much data');
  }
  try { return JSON.parse(raw || '{}') ?? {}; } catch { throw fail(400, 'Bad request'); }
}

export function createApp(store, now = Date.now) {
  const tries = new Map();

  function limit(req) {
    // The last forwarded address is the one added by Cloud Run's own proxy.
    const key = req.headers['x-forwarded-for']?.split(',').pop().trim() || req.socket.remoteAddress;
    const t = tries.get(key);
    if (!t || now() - t.start > 60_000) return tries.set(key, { start: now(), n: 1 });
    if (++t.n > 10) throw fail(429, 'Too many tries. Wait a minute.');
  }

  const hits = new Map();
  /** Caps every visitor at 120 API calls a minute. */
  function throttle(req) {
    const minute = Math.floor(now() / 60_000);
    const key = req.headers['x-forwarded-for']?.split(',').pop().trim() || req.socket.remoteAddress;
    const hit = hits.get(key);
    if (hit?.minute !== minute) hits.set(key, { minute, n: 1 });
    else if (++hit.n > 120) throw fail(429, 'Too many requests. Wait a minute.');
  }

  function session(req) {
    const key = hash((req.headers.authorization || '').replace('Bearer ', ''));
    for (const home of Object.values(store.homes)) {
      if (home.elder === key) return { home, key, role: 'elder' };
      if (home.guardians.includes(key) && home.until?.[key] > now()) return { home, key, role: 'guardian' };
    }
    throw fail(401, 'Please set up again');
  }

  /** Removes families whose grandparent phone has been silent for 90 days. */
  function purge() {
    for (const [id, home] of Object.entries(store.homes)) {
      if (now() - home.lastSeen > KEEP_FOR) delete store.homes[id];
    }
  }

  const token = () => randomBytes(32).toString('hex');

  const routes = {
    'POST /api/elder': async (req) => {
      limit(req);
      const b = await body(req);
      const profile = {
        name: text(b.name), ownPhone: phone(b.ownPhone), contactName: text(b.contactName), contactPhone: phone(b.contactPhone),
        wakeTime: time(b.wakeTime), mealTime: time(b.mealTime), medTime: time(b.medTime),
      };
      const secret = token();
      const code = newCode();
      purge();
      store.homes[code] = { invite: code, inviteUntil: now() + CODE_LIFE, profile, elder: hash(secret), guardians: [], events: [], alarmAt: 0, lastSeen: now() };
      return { token: secret, code };
    },
    'POST /api/guardian': async (req) => {
      limit(req);
      const code = text((await body(req)).code, 8).toUpperCase();
      purge();
      const home = Object.values(store.homes).find((h) => h.invite === code && h.inviteUntil > now());
      if (!home) throw fail(404, 'Code not found or expired');
      home.guardians = home.guardians.filter((g) => home.until?.[g] > now());
      if (home.guardians.length >= 3) throw fail(403, 'Three guardians already joined');
      const secret = token();
      home.guardians.push(hash(secret));
      home.until = { ...home.until, [hash(secret)]: now() + LOGIN_LIFE };
      return { token: secret };
    },
    'GET /api/state': async (req) => {
      const { home, role } = session(req);
      if (role === 'elder') home.lastSeen = now();
      const { profile, events, alarmAt, lastSeen } = home;
      return { profile, events, alarmAt, lastSeen, guardians: home.guardians.length };
    },
    'POST /api/event': async (req) => {
      const { home, role } = session(req);
      const { type } = await body(req);
      if (role !== 'elder' || !EVENTS.has(type)) throw fail(403, 'Not allowed');
      home.events = [...home.events, { type, at: now() }].slice(-50);
      if (type === 'awake') home.alarmAt = 0;
      return {};
    },
    'POST /api/code': async (req) => {
      const { home, role } = session(req);
      if (role !== 'elder') throw fail(403, 'Not allowed');
      Object.assign(home, { invite: newCode(), inviteUntil: now() + CODE_LIFE });
      return { code: home.invite };
    },
    'POST /api/delete': async (req) => {
      const { home, role, key } = session(req);
      if (role === 'guardian') home.guardians = home.guardians.filter((g) => g !== key);
      else delete store.homes[Object.keys(store.homes).find((id) => store.homes[id] === home)];
      return {};
    },
    'POST /api/alarm': async (req) => {
      const { home, role } = session(req);
      if (role !== 'guardian') throw fail(403, 'Not allowed');
      home.alarmAt ||= now();
      return {};
    },
  };

  return createServer(async (req, res) => {
    const send = (status, type, payload) => {
      res.writeHead(status, { ...HEADERS, 'Content-Type': `${type}; charset=utf-8` });
      res.end(payload);
    };
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && Object.hasOwn(FILES, path)) {
        const [name, type] = FILES[path];
        return send(200, type, await readFile(new URL(`./public/${name}`, import.meta.url)));
      }
      const route = `${req.method} ${path}`;
      if (!Object.hasOwn(routes, route)) throw fail(404, 'Not found');
      throttle(req);
      const result = await routes[route](req);
      if (req.method === 'POST') await store.save();
      send(200, 'application/json', JSON.stringify(result));
    } catch (err) {
      if (!err.status) console.error(err);
      send(err.status || 500, 'application/json', JSON.stringify({ error: err.status ? err.message : 'Server error' }));
    }
  });
}
