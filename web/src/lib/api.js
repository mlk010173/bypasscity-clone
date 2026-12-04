import { solveChallenge, powHeader } from './pow.js';

const base = import.meta.env.VITE_API_BASE || '';

async function withPow(fn) {
  try {
    return await fn();
  } catch (error) {
    if (error.code !== 'CHALLENGE_REQUIRED') throw error;
    const challenge = await fetch(`${base}/api/challenge`).then((r) => r.json());
    const solved = await solveChallenge(challenge);
    return fn(powHeader(solved));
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
  providers: () => request('/api/providers'),
  list: () => request('/api/list'),
  health: () => request('/api/health'),
  stats: () => request('/api/stats'),
  openapi: () => request('/openapi.json'),
  bypass: (url, { nocache = false } = {}) => withPow((pow) => request('/api/bypass', { method: 'POST', body: JSON.stringify({ url, nocache }) }, pow)),
  batch: (urls) => request('/api/batch', { method: 'POST', body: JSON.stringify({ urls }) }),
  paste: (url) => request(`/api/paste?url=${encodeURIComponent(url)}`)
};

/** Streams live progress over SSE (POST + fetch reader, so no EventSource limits). */
export async function bypassStream(url, { onStep, nocache = false, signal } = {}) {
  const res = await fetch(`${base}/api/bypass/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, nocache }),
    signal
  });
  if (!res.ok || !res.body) throw new Error(`Stream failed (${res.status})`);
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
