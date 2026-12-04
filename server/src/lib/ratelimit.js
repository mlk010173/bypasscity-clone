import { config } from '../config.js';

const buckets = new Map();

export function rateLimit(key, { windowMs = config.rateWindowMs, max = config.rateMax } = {}) {
  const now = Date.now();
  const row = buckets.get(key);
  if (!row || row.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, remaining: max - 1, reset: now + windowMs };
  }
  row.count++;
  if (buckets.size > 20000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  return { ok: row.count <= max, remaining: Math.max(0, max - row.count), reset: row.reset };
}

export function clientKey(req) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (typeof fwd === 'string' ? fwd.split(',')[0] : req.socket.remoteAddress) || 'unknown';
  return String(ip).trim();
}
