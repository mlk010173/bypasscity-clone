import { solveChallenge, powHeader } from './pow.js';
import { clientBypass } from './clientEngine.js';
import localProviders from './providers.json';

const base = import.meta.env.VITE_API_BASE || '';
let serverReady = null;

async function hasServer() {
  if (serverReady !== null) return serverReady;
  if (import.meta.env.VITE_STATIC_ONLY === 'true') return (serverReady = false);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${base}/api/health`, { signal: controller.signal });
    clearTimeout(timer);
    serverReady = res.ok;
  } catch {
    serverReady = false;
  }
  return serverReady;
}

async function withPow(fn) {
  try {
    return await fn();
  } catch (error) {
    if (error.code !== 'CHALLENGE_REQUIRED') throw error;
    const challenge = await fetch(`${base}/api/challenge`).then((r) => r.json());
    return fn(powHeader(await solveChallenge(challenge)));
  }
}

async function request(path, options = {}, powToken) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (powToken) headers['X-Pow'] = powToken;
  const res = await fetch(`${base}${path}`, { ...options, headers });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { ok: false, message: text.slice(0, 200) }; }
  if (!res.ok || data.ok === false) {
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.code = data.code || 'REQUEST_FAILED';
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  async providers() {
    if (await hasServer()) {
      try { return await request('/api/providers'); } catch { /* fall back */ }
    }
    const tiers = localProviders.reduce((acc, provider) => { acc[provider.tier] = (acc[provider.tier] || 0) + 1; return acc; }, {});
    return { total: localProviders.length, summary: { total: localProviders.length, tiers }, capabilities: { browserEngine: 'client', browserReady: true }, providers: localProviders };
  },
  async list() {
    return { ok: true, providers: localProviders.map((provider) => provider.name) };
  },
  async health() {
    return { ok: true, engine: (await hasServer()) ? 'server' : 'browser-client' };
  },
  async stats() {
    if (await hasServer()) { try { return await request('/api/stats'); } catch { /* ignore */ } }
    return { cache: { size: 0, max: 0 }, providers: { total: localProviders.length }, engine: 'browser-client' };
  },
  async openapi() {
    if (await hasServer()) { try { return await request('/openapi.json'); } catch { /* ignore */ } }
    return {
      openapi: '3.0.3',
      info: { title: 'bypass.city clone API', version: '1.0.0 (static build)' },
      paths: {
        '/api/bypass': { post: { summary: 'Resolve a link (server) or run the browser engine (static build)' } },
        '/api/bypass/stream': { post: { summary: 'Same, streaming every step over SSE' } },
        '/api/batch': { post: { summary: 'Resolve up to 10 links at once' } },
        '/api/providers': { get: { summary: 'Provider catalogue with support tiers' } },
        '/api/list': { get: { summary: 'Provider names only' } },
        '/api/paste': { get: { summary: 'Extract paste content' } },
        '/api/health': { get: { summary: 'Liveness and engine info' } }
      }
    };
  },
  async bypass(url, { nocache = false, onStep } = {}) {
    if (await hasServer()) {
      try {
        return await withPow((pow) => request('/api/bypass', { method: 'POST', body: JSON.stringify({ url, nocache }) }, pow));
      } catch (error) {
        if (error.status && error.status < 500) throw error;
      }
    }
    return clientBypass(url, { onStep });
  },
  async batch(urls) {
    if (await hasServer()) { try { return await request('/api/batch', { method: 'POST', body: JSON.stringify({ urls }) }); } catch { /* fall back */ } }
    const results = [];
    for (const url of urls) {
      try { results.push({ ok: true, input: url, ...(await clientBypass(url)) }); }
      catch (error) { results.push({ ok: false, input: url, message: error.message, code: error.code }); }
    }
    return { ok: true, count: results.length, results };
  },
  async paste(url) {
    const data = await this.bypass(url);
    return data.result;
  }
};

/** Streams live progress; falls back to the in-browser engine when there is no server. */
export async function bypassStream(url, { onStep, nocache = false, signal } = {}) {
  if (await hasServer()) {
    try {
      const res = await fetch(`${base}/api/bypass/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, nocache }),
        signal
      });
      if (res.ok && res.body) return await readStream(res, onStep);
    } catch { /* fall back to the browser engine */ }
  }
  return clientBypass(url, { onStep, nocache });
}

async function readStream(res, onStep) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = null;
  let failure = null;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';
    for (const frame of frames) {
      const eventLine = frame.match(/^event: (.+)$/m);
      const dataLine = frame.match(/^data: (.+)$/m);
      if (!eventLine || !dataLine) continue;
      const payload = JSON.parse(dataLine[1]);
      if (eventLine[1] === 'step') onStep?.(payload);
      if (eventLine[1] === 'result') result = payload;
      if (eventLine[1] === 'error') failure = payload;
    }
  }
  if (failure) {
    const error = new Error(failure.message);
    error.code = failure.code;
    throw error;
  }
  if (!result) throw new Error('Stream ended without a result');
  return result;
}
