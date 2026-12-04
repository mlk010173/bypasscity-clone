import { absolutize } from './net.js';

const URL_RE = /https?:\/\/[^\s"'<>\\\\)]+/gi;

export const decodeEntities = (s = '') =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&nbsp;/g, ' ');

export function safeJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

/** Recursively hunt for the first string that looks like an absolute destination URL. */
export function deepFindUrl(node, { keys = [], depth = 0, skip = [] } = {}) {
  if (depth > 8 || node == null) return null;
  if (typeof node === 'string') {
    const v = node.trim();
    return /^https?:\/\//i.test(v) && !skip.some((s) => v.includes(s)) ? v : null;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = deepFindUrl(item, { keys, depth: depth + 1, skip });
      if (found) return found;
    }
    return null;
  }
  if (typeof node === 'object') {
    const entries = Object.entries(node);
    if (keys.length) entries.sort(([a], [b]) => (keys.includes(b) ? 1 : 0) - (keys.includes(a) ? 1 : 0));
    for (const [key, value] of entries) {
      if (/^(thumbnail|image|icon|logo|avatar|banner|favicon|css|js|script)/i.test(key)) continue;
      const found = deepFindUrl(value, { keys, depth: depth + 1, skip });
      if (found) return found;
    }
  }
  return null;
}

export function findMetaRefresh(html, base) {
  const re = /<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["']?\s*\d+\s*;\s*url=([^"'>]+)/i;
  const m = html.match(re);
  return m ? absolutize(decodeEntities(m[1].replace(/^['"]|['"]$/g, '')), base) : null;
}

export function findJsRedirect(html, base) {
  const patterns = [
    /(?:window\.|document\.|top\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i,
    /location\.(?:replace|assign)\(\s*["']([^"']+)["']/i,
    /(?:window\.|document\.)?open\(\s*["']([^"']+)["']/i
  ];
  for (const re of patterns) {
    const m = html.match(re);
    const abs = m && absolutize(m[1], base);
    if (abs && /^https?:/i.test(abs)) return abs;
  }
  return null;
}

export function findDataAttributes(html, base) {
  const re = /data-(?:url|href|link|destination|target|redirect)=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const abs = absolutize(decodeEntities(m[1]), base);
    if (abs && /^https?:/i.test(abs)) return abs;
  }
  return null;
}

export function findScriptJson(html, base, skip = []) {
  const blocks = [];
  const re = /<script[^>]*type=["']application\/(?:ld\+)?json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) blocks.push(m[1]);
  const nextData = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (nextData) blocks.push(nextData[1]);
  for (const block of blocks) {
    const parsed = safeJson(block);
    if (!parsed) continue;
    const found = deepFindUrl(parsed, { keys: ['url', 'target', 'destination', 'link', 'redirect', 'final_url', 'long_url', 'unlock_url', 'value'], skip });
    if (found) return found;
  }
  return null;
}

export function findJsonKeys(html, base, skip = []) {
  const keys = ['destination', 'final_url', 'finalUrl', 'redirect_url', 'redirectUrl', 'unlock_url', 'unlockUrl', 'long_url', 'longUrl', 'target_url', 'targetUrl', 'download_url', 'downloadUrl', 'destinationUrl'];
  for (const key of keys) {
    const re = new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`, 'i');
    const m = html.match(re);
    if (m) {
      const abs = absolutize(decodeEntities(m[1].replace(/\\\//g, '/')), base);
      if (abs && /^https?:/i.test(abs) && !skip.some((s) => abs.includes(s))) return abs;
    }
  }
  return null;
}

export function findAnchors(html, base, skip = []) {
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi;
  const candidates = [];
  let m;
  while ((m = re.exec(html))) {
    const abs = absolutize(decodeEntities(m[1]), base);
    if (!abs || !/^https?:/i.test(abs)) continue;
    if (skip.some((s) => abs.includes(s))) continue;
    const text = decodeEntities(m[2].replace(/<[^>]+>/g, '')).trim();
    const weight = /(continue|proceed|get\s*link|click here|download|unlock|go to|open)/i.test(text) ? 2 : 1;
    candidates.push({ url: abs, text, weight });
  }
  candidates.sort((a, b) => b.weight - a.weight);
  return candidates[0]?.url || null;
}

/** Anchors that literally ask the visitor to continue (same host allowed). */
export function findActionAnchor(html, base, skip = []) {
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    const abs = absolutize(decodeEntities(m[1]), base);
    if (!abs || !/^https?:/i.test(abs) || abs === base) continue;
    if (skip.some((s) => abs.includes(s))) continue;
    const text = decodeEntities(m[2].replace(/<[^>]+>/g, '')).trim();
    if (/(continue|proceed|get\s*link|click here|download|unlock|go to|open link|here)/i.test(text)) return abs;
  }
  return null;
}

export function decodeBase64Url(value) {
  const cleaned = value.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const decoded = Buffer.from(cleaned, 'base64').toString('utf8');
    return /^https?:\/\//i.test(decoded) || /^[ -~\n\t]{8,}$/.test(decoded) ? decoded : null;
  } catch { return null; }
}

export function findEncodedParams(url, base) {
  let parsed;
  try { parsed = new URL(url, base); } catch { return null; }
  for (const [, value] of parsed.searchParams) {
    const decoded = decodeBase64Url(value);
    if (decoded && /^https?:\/\//i.test(decoded.trim())) return decoded.trim();
    if (/^https?%3A%2F%2F/i.test(value)) { try { return decodeURIComponent(value); } catch { /* ignore */ } }
  }
  return null;
}

export function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();
}

/** Best-effort paste body: the biggest <pre>/<textarea>/<code> block, else readable text. */
export function extractPasteBody(html) {
  const blocks = [];
  for (const tag of ['textarea', 'pre', 'code']) {
    const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
    let m;
    while ((m = re.exec(html))) blocks.push(decodeEntities(m[1].replace(/<[^>]+>/g, '')));
  }
  blocks.sort((a, b) => b.length - a.length);
  const best = blocks[0];
  if (best && best.trim().length > 20) return best.replace(/\r\n/g, '\n').trim();
  const text = htmlToText(html);
  return text.length > 40 ? text : '';
}

export function looksLikePaste(content) {
  if (!content) return false;
  const trimmed = content.trim();
  if (trimmed.length < 24) return false;
  if (/^(<!doctype|<html)/i.test(trimmed)) return false;
  return true;
}

export function allUrls(text) {
  return [...new Set(String(text).match(URL_RE) || [])];
}
