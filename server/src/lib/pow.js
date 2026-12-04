import crypto from 'node:crypto';
import { config } from '../config.js';

const used = new Map(); // challenge -> expires

const sign = (payload) => crypto.createHmac('sha256', config.powSecret).update(payload).digest('hex');

export function createChallenge() {
  const challenge = crypto.randomBytes(16).toString('hex');
  const expires = Date.now() + config.powTtlMs;
  const payload = `${challenge}.${expires}.${config.powDifficulty}`;
  return { challenge, difficulty: config.powDifficulty, expires, signature: sign(payload), algorithm: 'sha256', prefix: '0'.repeat(config.powDifficulty) };
}

export function verifyChallenge({ challenge, nonce, expires, signature }) {
  if (!challenge || nonce === undefined || !expires || !signature) return { ok: false, reason: 'missing-fields' };
  if (Date.now() > Number(expires)) return { ok: false, reason: 'expired' };
  const expected = sign(`${challenge}.${expires}.${config.powDifficulty}`);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'bad-signature' };
  if (used.has(challenge)) return { ok: false, reason: 'replayed' };
  const hash = crypto.createHash('sha256').update(`${challenge}${nonce}`).digest('hex');
  if (!hash.startsWith('0'.repeat(config.powDifficulty))) return { ok: false, reason: 'insufficient-work' };
  used.set(challenge, Number(expires));
  for (const [key, exp] of used) if (exp < Date.now()) used.delete(key);
  return { ok: true, hash };
}
