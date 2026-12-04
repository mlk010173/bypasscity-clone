import { Router } from 'express';
import { config } from '../config.js';
import { engine, BypassError } from '../engine.js';
import { providers, providerSummary } from '../registry.js';
import { createChallenge, verifyChallenge } from '../lib/pow.js';
import { rateLimit, clientKey } from '../lib/ratelimit.js';
import { createProgress, sse } from '../lib/events.js';
import { extractPaste } from '../resolvers/pastes.js';
import { normalizeInputUrl } from '../lib/net.js';

export const api = Router();

const limit = (req, res, next) => {
  const verdict = rateLimit(clientKey(req));
  res.setHeader('X-RateLimit-Remaining', String(verdict.remaining));
  res.setHeader('X-RateLimit-Reset', String(verdict.reset));
  if (!verdict.ok) return res.status(429).json({ ok: false, message: 'Too many requests, slow down a little.', code: 'RATE_LIMITED' });
  next();
};

const checkPow = (req) => {
  if (!config.requirePow) return { ok: true };
  const header = req.headers['x-pow'];
  if (!header) return { ok: false, reason: 'missing' };
  try {
    const payload = JSON.parse(Buffer.from(String(header), 'base64').toString('utf8'));
    return verifyChallenge(payload);
  } catch { return { ok: false, reason: 'malformed' }; }
};

api.get('/health', (req, res) => {
  res.json({ ok: true, name: config.siteName, version: config.version, uptime: Math.round(process.uptime()), providers: providerSummary() });
});

api.get('/available', (req, res) => res.json(providers.map((p) => p.name)));

api.get('/list', (req, res) =>
  res.json(providers.map((p) => ({ name: p.name, domains: p.domains, kind: p.kind, tier: p.tier, comment: p.note || '' })))
);

api.get('/providers', async (req, res) => {
  const caps = await engine.capabilities();
  res.json({ total: providers.length, summary: providerSummary(), capabilities: caps, providers });
});

api.get('/challenge', (req, res) => res.json(createChallenge()));

api.get('/stats', (req, res) => {
  res.json({ cache: engine.cache.stats(), providers: providerSummary(), uptime: Math.round(process.uptime()) });
});

api.get('/paste', limit, async (req, res, next) => {
  try {
    const url = normalizeInputUrl(req.query.url || '');
    res.json({ ok: true, result: await extractPaste(url.toString()) });
  } catch (error) {
    next(error instanceof BypassError ? error : new BypassError(error.message, error.code || 'PASTE_FAILED'));
  }
});

api.post('/bypass', limit, async (req, res, next) => {
  try {
    const pow = checkPow(req);
    if (!pow.ok) return res.status(403).json({ ok: false, message: 'Challenge required.', code: 'CHALLENGE_REQUIRED', reason: pow.reason });
    const { url, nocache } = req.body || {};
    if (!url) return res.status(400).json({ ok: false, message: 'Send a link in the "url" field.', code: 'MISSING_URL' });
    const result = await engine.run(url, { nocache: Boolean(nocache) });
    res.json(result);
  } catch (error) { next(error); }
});

api.post('/bypass/stream', limit, async (req, res) => {
  const { url, nocache } = req.body || {};
  const stream = sse(res);
  const heartbeat = setInterval(() => stream.send('ping', { at: Date.now() }), 15000);
  const progress = createProgress((event) => stream.send('step', event));
  try {
    if (!url) throw new BypassError('Send a link in the "url" field.', 'MISSING_URL', 400);
    const result = await engine.run(url, { emit: progress.emit, nocache: Boolean(nocache) });
    stream.send('result', result);
  } catch (error) {
    stream.send('error', { message: error.message, code: error.code || 'BYPASS_FAILED' });
  } finally {
    clearInterval(heartbeat);
    stream.close();
  }
});

api.post('/batch', limit, async (req, res, next) => {
  try {
    const urls = Array.isArray(req.body?.urls) ? req.body.urls.slice(0, config.batchMax) : [];
    if (!urls.length) return res.status(400).json({ ok: false, message: 'Send a "urls" array.', code: 'MISSING_URLS' });
    const results = await Promise.all(
      urls.map(async (url) => {
        try { return await engine.run(url); }
        catch (error) { return { ok: false, input: url, message: error.message, code: error.code || 'BYPASS_FAILED' }; }
      })
    );
    res.json({ ok: true, count: results.length, results });
  } catch (error) { next(error); }
});

api.use((req, res) => res.status(404).json({ ok: false, message: 'Unknown endpoint.', code: 'NOT_FOUND' }));

api.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error('[api]', error);
  res.status(status).json({ ok: false, message: error.message || 'Unexpected error.', code: error.code || 'INTERNAL' });
});
