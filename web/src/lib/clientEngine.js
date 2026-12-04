import providers from './providers.json';

const PASTE_RAW = {
  'pastebin': (id) => `https://pastebin.com/raw/${id}`,
  'rentry': (id) => `https://rentry.co/${id}/raw`,
  'rentry-xyz': (id) => `https://rentry.co/${id}/raw`,
  'hastebin': (id) => `https://hastebin.com/raw/${id}`,
  'github-gist': (id) => `https://gist.githubusercontent.com/${id}/raw`,
  'pastefy': (id) => `https://pastefy.app/api/v1/paste/${id}`,
  'telegraph': (id) => `https://api.telegra.ph/getPage/${id}?return_content=true`,
  'controlc': (id) => `https://controlc.com/${id}`,
  'justpasteit': (id) => `https://justpaste.it/${id}`,
  'pastelink': (id) => `https://pastelink.net/${id}`,
  'privatebin': (id) => `https://privatebin.net/?${id}`
};

// public read-only CORS relays, tried in order
const READER = 'https://r.jina.ai/';
const RELAYS = [
  (target) => `${READER}${target}`,
  (target) => `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
  (target) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(target)}`
];

const NOISE = /(google|gstatic|googleapis|cloudflare|sentry|doubleclick|facebook|analytics|googletagmanager|jsdelivr|unpkg|cdnjs|hcaptcha|recaptcha|turnstile|adservice|taboola|outbrain|propellerads|popads|exoclick|juicyads|trafficjunky|imagedelivery|stripe|chargebee)/i;
const GATE = /(linkvertise|link-hub|link-target|link-center|link-to|direct-link|work\.ink|loot-link|lootlinks|sub2unlock|sub2get|rekonise|adfoc|shorte\.st|exe\.io|cuty\.io|boost\.ink|mboost|letsboost|socialwolvez|linkunlocker|link2unlock|vplink|shrinkme|quickgate|linkgec)/i;
const ACTION = /(continue|get\s*(access|link)|unlock|proceed|click\s*here|download|access|next|claim)/i;
const ASSET = /\.(png|jpe?g|gif|svg|webp|ico|woff2?|ttf|css|m?js|map)(\?|$)/i;

export function detectProvider(rawUrl) {
  let host;
  try { host = new URL(rawUrl).hostname.replace(/^www\./, ''); } catch { return null; }
  return providers.find((provider) => provider.domains.some((domain) => host === domain || host.endsWith(`.${domain}`))) || null;
}

function normalize(raw) {
  const value = String(raw || '').trim();
  if (!value) throw new Error('Paste a link first.');
  const withScheme = /^[a-z]+:\/\//i.test(value) ? value : `https://${value}`;
  const parsed = new URL(withScheme);
  if (!/^https?:$/.test(parsed.protocol)) throw new Error('Only http and https links work.');
  if (!parsed.hostname.includes('.')) throw new Error('That does not look like a link.');
  return parsed;
}

async function readTarget(target, { html = false } = {}) {
  let lastError;
  for (const build of RELAYS) {
    try {
      const response = await fetch(build(target), {
        headers: html ? { 'X-Return-Format': 'html' } : undefined
      });
      if (!response.ok) throw new Error(`relay ${response.status}`);
      const text = await response.text();
      if (text) return text;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Every reader failed');
}

function absolutize(value, base) {
  try { return new URL(value.replace(/&amp;/g, '&'), base).toString(); } catch { return null; }
}

function isCandidate(candidate, startHost) {
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === startHost) return false;
    if (NOISE.test(host) || GATE.test(host)) return false;
    if (ASSET.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

/** "Final URL:" line that the reader prepends to every page. */
function findFinalUrl(text) {
  const match = text.match(/^Final URL:\s*(\S+)/m);
  return match ? match[1].trim() : null;
}

function findInHtml(html, base, startHost) {
  const meta = html.match(/<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>\s]+)/i);
  if (meta) {
    const next = absolutize(meta[1], base);
    if (next && isCandidate(next, startHost)) return { url: next, via: 'meta refresh' };
  }
  const location = html.match(/(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i) || html.match(/location\.replace\(\s*["']([^"']+)["']/i);
  if (location) {
    const next = absolutize(location[1], base);
    if (next && isCandidate(next, startHost)) return { url: next, via: 'javascript redirect' };
  }
  const keyed = html.match(/"(?:url|destination|target|dest|link|long_url|unlock_url|destinationUrl|redirect|redirect_url|final_url)"\s*:\s*"(https?:[^"]+)"/i);
  if (keyed) {
    const next = absolutize(keyed[1].replace(/\\\//g, '/'), base);
    if (next && isCandidate(next, startHost)) return { url: next, via: 'embedded json' };
  }
  const anchors = [...html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,80}?)<\/a>/gi)];
  for (const [, href, label] of anchors) {
    if (!ACTION.test(label.replace(/<[^>]+>/g, ''))) continue;
    const next = absolutize(href, base);
    if (next && isCandidate(next, startHost)) return { url: next, via: 'action link' };
  }
  const download = html.match(/href=["']([^"']+\.(?:zip|rar|7z|pdf|apk|exe|dmg|txt|json|mp4|mkv)(?:\?[^"']*)?)["']/i);
  if (download) {
    const next = absolutize(download[1], base);
    if (next && isCandidate(next, startHost)) return { url: next, via: 'download link' };
  }
  return null;
}

/** Markdown links the reader produces: [label](https://...) */
function findInMarkdown(text, startHost) {
  const links = [...text.matchAll(/\[([^\]]{0,60})\]\((https?:\/\/[^)\s]+)\)/g)];
  for (const [, label, href] of links) {
    if (!ACTION.test(label)) continue;
    if (!isCandidate(href, startHost)) continue;
    return { url: href, via: 'action link' };
  }
  return null;
}

function decode(html) {
  return html
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function extractPaste(html) {
  const blocks = [...html.matchAll(/<(?:pre|textarea|code)[^>]*>([\s\S]{20,}?)<\/(?:pre|textarea|code)>/gi)]
    .map((match) => match[1])
    .sort((a, b) => b.length - a.length);
  if (!blocks.length) return null;
  return decode(blocks[0].replace(/<[^>]+>/g, ''));
}

/**
 * Bypass engine that runs entirely in the browser, so the static site works on
 * GitHub Pages with no server: redirects are followed through a read-only CORS
 * reader, and the same extraction rules as the server run on the returned page.
 */
export async function clientBypass(rawUrl, { onStep = () => {}, nocache = false } = {}) {
  const started = performance.now();
  let counter = 0;
  const step = (stage, message, extra = {}) => onStep({ step: (counter += 1), stage, message, at: Math.round(performance.now() - started), ...extra });
  const url = normalize(rawUrl);
  const startHost = url.hostname.replace(/^www\./, '');
  const provider = detectProvider(url.toString());
  step('detect', provider ? `Detected ${provider.name}` : `No specific provider for ${startHost}`, { provider: provider?.id });

  const finish = (result) => ({
    ok: true,
    input: url.toString(),
    provider: provider ? { id: provider.id, name: provider.name, kind: provider.kind, tier: provider.tier } : null,
    result,
    hops,
    durationMs: Math.round(performance.now() - started),
    engine: 'browser-client'
  });

  const hops = [];
  const fail = (message, code = 'NO_DESTINATION') => {
    const error = new Error(message);
    error.code = code;
    throw error;
  };

  // 1. paste providers with a documented raw endpoint
  if (provider && PASTE_RAW[provider.id]) {
    const id = url.pathname.split('/').filter(Boolean).pop() || '';
    const target = PASTE_RAW[provider.id](id.replace(/\.(com|co|it|net|app|org)$/, ''));
    step('paste', `Reading ${provider.name}`);
    try {
      const raw = await readTarget(target);
      const content = provider.id === 'telegraph'
        ? (JSON.parse(raw).result?.content?.map((node) => (node.children || []).map((child) => child.text || '').join('')).join('\n') || raw)
        : raw;
      if (content && content.length > 8) {
        return finish({ type: 'paste', provider: provider.name, content, title: provider.name, source: url.toString() });
      }
    } catch { /* fall through */ }
  }

  // 2. unwrap ?url=/?q= style wrappers (google-url, link-to, redirectors)
  let current = url.toString();
  const WRAPPER_KEYS = ['url', 'q', 'u', 'target', 'dest', 'destination', 'redirect', 'redirect_url', 'to', 'link', 'goto', 'out'];
  for (const key of WRAPPER_KEYS) {
    const value = url.searchParams.get(key);
    if (!value || !/^https?:\/\//i.test(value)) continue;
    if (!isCandidate(value, startHost)) continue;
    hops.push({ from: current, to: value, status: 'param' });
    step('extract', `Destination unwrapped from the ?${key}= parameter`);
    current = value;
    break;
  }
  const visited = new Set([current]);
  for (let hop = 0; hop < 4; hop++) {
    step('fetch', `Opening ${new URL(current).hostname}${hop ? ` (hop ${hop + 1})` : ''}`);

    // 2a. reader metadata gives the final URL after HTTP redirects
    let markdown = '';
    try {
      markdown = await readTarget(current);
      const finalUrl = findFinalUrl(markdown);
      if (finalUrl && finalUrl !== current && isCandidate(finalUrl, startHost) && !visited.has(finalUrl)) {
        hops.push({ from: current, to: finalUrl, status: 302 });
        step('redirect', `${new URL(finalUrl).hostname} answered`, { status: 302 });
        visited.add(finalUrl);
        current = finalUrl;
        continue;
      }
      if (/Target URL returned error 404|Not Found \(#404\)/.test(markdown.slice(0, 400))) {
        fail('Link not found (404).', 'NOT_FOUND');
      }
    } catch { /* try html next */ }

    // 2b. raw html gives us the page signals
    let html = '';
    try { html = await readTarget(current, { html: true }); } catch { /* ignore */ }

    if (html) {
      const found = findInHtml(html, current, startHost);
      if (found) {
        hops.push({ from: current, to: found.url, status: 'page' });
        step('extract', `Destination found via ${found.via}`);
        if (visited.has(found.url)) break;
        visited.add(found.url);
        current = found.url;
        continue;
      }
      const paste = extractPaste(html);
      if (paste && paste.length > 60) {
        step('paste', 'Paste content extracted');
        return finish({ type: 'paste', provider: provider?.name || 'Paste', content: paste, title: provider?.name || 'Paste', source: current });
      }
    }

    if (markdown) {
      const found = findInMarkdown(markdown, startHost);
      if (found) {
        hops.push({ from: current, to: found.url, status: 'page' });
        step('extract', `Destination found via ${found.via}`);
        current = found.url;
        continue;
      }
      const body = markdown.split(/Markdown Content:\s*/)[1] || '';
      if (body.trim().length > 60) {
        step('paste', 'Page content extracted');
        return finish({ type: 'text', provider: provider?.name || 'Page', content: body.trim().slice(0, 200000), title: provider?.name || 'Page content', source: current });
      }
    }
    break;
  }

  if (current !== url.toString() && !GATE.test(new URL(current).hostname)) {
    step('done', `Resolved to ${new URL(current).hostname}`);
    return finish({ type: 'link', url: current, destination: current, provider: provider?.name || new URL(current).hostname });
  }

  if (provider && provider.tier === 'browser') {
    fail(`${provider.name} only exposes the link after interactive steps (click/ads). Open it in your browser, or run the local API with the headless engine (npm start) for full support.`, 'NEEDS_BROWSER');
  }
  fail('No destination found for this link.', 'NO_DESTINATION');
}
