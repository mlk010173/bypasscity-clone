const bool = (v, d) => (v === undefined ? d : /^(1|true|yes|on)$/i.test(String(v)));
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));

export const config = {
  port: num(process.env.PORT, 8787),
  siteName: process.env.SITE_NAME || 'bypass.city',
  version: '1.0.0',
  corsOrigins: (process.env.CORS_ORIGINS || '*').split(',').map((s) => s.trim()),
  // anti-abuse: self-hosted proof-of-work challenge (replaces the 3rd-party captcha)
  requirePow: bool(process.env.REQUIRE_POW, false),
  powDifficulty: num(process.env.POW_DIFFICULTY, 3),
  powSecret: process.env.POW_SECRET || 'change-me-in-production',
  powTtlMs: num(process.env.POW_TTL_MS, 5 * 60 * 1000),
  // network
  maxHops: num(process.env.MAX_HOPS, 10),
  requestTimeoutMs: num(process.env.REQUEST_TIMEOUT_MS, 12000),
  maxBodyBytes: num(process.env.MAX_BODY_BYTES, 3 * 1024 * 1024),
  // cache
  cacheTtlMs: num(process.env.CACHE_TTL_MS, 10 * 60 * 1000),
  cacheMax: num(process.env.CACHE_MAX, 2000),
  // rate limit
  rateWindowMs: num(process.env.RATE_WINDOW_MS, 60 * 1000),
  rateMax: num(process.env.RATE_MAX, 60),
  batchMax: num(process.env.BATCH_MAX, 10),
  // optional headless engine for JS/anti-bot protected providers
  browserEngine: process.env.BROWSER_ENGINE || 'auto', // auto | off
  browserTimeoutMs: num(process.env.BROWSER_TIMEOUT_MS, 30000),
  allowPrivateHosts: bool(process.env.ALLOW_PRIVATE_HOSTS, false)
};
