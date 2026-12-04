import dns from 'node:dns/promises';
import { config } from '../config.js';

const UA_POOL = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
];
let uaIndex = 0;
export const nextUserAgent = () => UA_POOL[uaIndex++ % UA_POOL.length];

const PRIVATE_V4 = [
  [/^10\./, '10.0.0.0/8'], [/^127\./, 'loopback'], [/^169\.254\./, 'link-local/metadata'],
  [/^192\.168\./, '192.168.0.0/16'], [/^172\.(1[6-9]|2\d|3[01])\./, '172.16.0.0/12'],
  [/^0\./, 'this-network'], [/^100\.(6[4-9]|[7-9]\d|1[0-2]\d)\./, 'cgnat']
];

export class UnsafeUrlError extends Error {
  constructor(message) { super(message); this.name = 'UnsafeUrlError'; this.code = 'UNSAFE_URL'; }
}

export function normalizeInputUrl(raw) {
  const source = String(raw || '').trim();
  if (!source) throw new UnsafeUrlError('Empty link');
  let value = source.replace(/\s+/g, '');
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) && !/^https?:\/\//i.test(value)) throw new UnsafeUrlError('Only http(s) links are supported');
  if (!/^https?:\/\//i.test(value)) {
    const hostLike = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(\/|\?|#|$)/i;
    if (!hostLike.test(value.replace(/^\/+/, ''))) throw new UnsafeUrlError('That does not look like a link');
    value = 'https://' + value.replace(/^\/+/, '');
  }
  let url;
  try { url = new URL(value); } catch { throw new UnsafeUrlError('Invalid link'); }
  if (!/^https?:$/.test(url.protocol)) throw new UnsafeUrlError('Only http(s) links are supported');
  if (url.username || url.password) throw new UnsafeUrlError('Links with credentials are not allowed');
  return url;
}

export async function assertPublicHost(url) {
  if (config.allowPrivateHosts) return true;
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host)) throw new UnsafeUrlError('Private hosts are blocked');
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':');
  if (isIp) {
    if (host.includes(':')) {
      if (/^(::1|fc|fd|fe80)/i.test(host)) throw new UnsafeUrlError('Private hosts are blocked');
      return true;
    }
    if (PRIVATE_V4.some(([re]) => re.test(host))) throw new UnsafeUrlError('Private hosts are blocked');
    return true;
  }
  let records = [];
  try { records = await dns.lookup(host, { all: true, verbatim: true }); } catch { return true; }
  for (const r of records) {
    if (r.family === 4 && PRIVATE_V4.some(([re]) => re.test(r.address))) throw new UnsafeUrlError('Host resolves to a private address');
    if (r.family === 6 && /^(::1|fc|fd|fe80)/i.test(r.address)) throw new UnsafeUrlError('Host resolves to a private address');
  }
  return true;
}

const DEFAULT_HEADERS = {
  'user-agent': UA_POOL[0],
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
  'accept-language': 'en-US,en;q=0.9,pt-BR;q=0.8',
  'cache-control': 'no-cache',
  pragma: 'no-cache',
  'upgrade-insecure-requests': '1'
};

export async function readLimited(res, maxBytes = config.maxBodyBytes) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { chunks.push(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes)))); break; }
      chunks.push(value);
    }
  } finally {
    try { await reader.cancel(); } catch { /* ignore */ }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

/**
 * Fetch a URL without following redirects. Returns status, headers, body and
 * the effective URL. Enforces the SSRF guard, timeouts and body size limits.
 */
export async function fetchOnce(target, options = {}) {
  const url = target instanceof URL ? target : normalizeInputUrl(target);
  await assertPublicHost(url);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error('Request timeout')), options.timeout ?? config.requestTimeoutMs);
  if (options.signal) options.signal.addEventListener('abort', () => controller.abort(options.signal.reason), { once: true });
  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      redirect: 'manual',
      headers: { ...DEFAULT_HEADERS, 'user-agent': options.userAgent || nextUserAgent(), ...(options.headers || {}) },
      body: options.body,
      signal: controller.signal
    });
    const contentType = res.headers.get('content-type') || '';
    const isText = /text|json|javascript|xml|html|plain/i.test(contentType) || !contentType;
    const body = isText ? await readLimited(res, options.maxBytes) : '';
    return {
      url: url.toString(),
      status: res.status,
      ok: res.status >= 200 && res.status < 300,
      location: res.headers.get('location') || null,
      contentType,
      headers: Object.fromEntries(res.headers.entries()),
      body
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function absolutize(maybeRelative, base) {
  if (!maybeRelative) return null;
  try { return new URL(String(maybeRelative).trim(), base).toString(); } catch { return null; }
}
