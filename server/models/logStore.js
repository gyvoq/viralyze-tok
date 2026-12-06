'use strict';

const { connect } = require('./db');

const MAX = 300;
const KEEP_SEC = 60 * 60 * 24 * 186;
const DAY_MS = 24 * 60 * 60 * 1000;

let colPromise = null;

function getCol() {
  if (colPromise) return colPromise;
  colPromise = (async () => {
    const col = (await connect()).collection('access_logs');
    await col.createIndex({ key: 1, t: -1 });
    await col.createIndex({ at: 1 }, { expireAfterSeconds: KEEP_SEC });
    return col;
  })().catch((err) => {
    colPromise = null;
    throw err;
  });
  return colPromise;
}

function uaLabel(ua) {
  ua = String(ua || '');
  const b = /SamsungBrowser/i.test(ua) ? 'Samsung Internet'
    : /EdgA?\//i.test(ua) ? 'Edge'
    : /OPR\/|Opera/i.test(ua) ? 'Opera'
    : /FxiOS|Firefox/i.test(ua) ? 'Firefox'
    : /CriOS|Chrome/i.test(ua) ? 'Chrome'
    : /Safari/i.test(ua) ? 'Safari' : 'Outro navegador';
  const os = /Android/i.test(ua) ? 'Android'
    : /iPhone|iPod/i.test(ua) ? 'iPhone'
    : /iPad/i.test(ua) ? 'iPad'
    : /Windows/i.test(ua) ? 'Windows'
    : /CrOS/i.test(ua) ? 'Chromebook'
    : /Mac OS X|Macintosh/i.test(ua) ? 'Mac'
    : /Linux/i.test(ua) ? 'Linux' : '';
  return os ? b + ' · ' + os : b;
}

async function logEvent(key, ev, req, extra = {}) {
  if (!key) return;
  const e = { key, ev, t: Date.now(), at: new Date() };
  if (req) {
    e.ip = String(req.ip || '').slice(0, 64);
    e.ua = uaLabel(req.headers && req.headers['user-agent']);
  }
  ['d', 'why', 'how'].forEach((f) => {
    if (extra[f]) e[f] = String(extra[f]).replace(/[\r\n\t]/g, ' ').slice(0, 60);
  });
  try {
    const c = await getCol();
    await c.insertOne(e);
  } catch (err) {
    console.error('[Log] falhou:', err.message);
  }
}

async function logAccess(key, d, req) {
  if (!key || !d) return;
  try {
    const c = await getCol();
    const seen = await c.findOne({ key, d, ev: { $in: ['login', 'access'] }, t: { $gt: Date.now() - DAY_MS } });
    if (seen) return;
  } catch (err) {
    console.error('[Log] falhou:', err.message);
    return;
  }
  await logEvent(key, 'access', req, { d });
}

async function getLogs(key) {
  const c = await getCol();
  const rows = await c.find({ key }).sort({ t: -1 }).limit(MAX).toArray();
  return rows.map(({ _id, key: _k, at, ...r }) => r);
}

async function removeByKey(key) {
  try {
    const c = await getCol();
    await c.deleteMany({ key });
  } catch (err) {
    console.error('[Log] falhou:', err.message);
  }
}

module.exports = { logEvent, logAccess, getLogs, removeByKey };
