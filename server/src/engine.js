import { config } from './config.js';
import { normalizeInputUrl, fetchOnce, absolutize, UnsafeUrlError } from './lib/net.js';
import { detectProvider } from './registry.js';
import {
  findMetaRefresh, findJsRedirect, findScriptJson, findJsonKeys, findAnchors,
  findDataAttributes, findEncodedParams, findActionAnchor, looksLikePaste
} from './lib/extract.js';
import { extractPaste, isPasteUrl } from './resolvers/pastes.js';
import { tryApiAttempts } from './resolvers/apis.js';
import { browserResolve, browserAvailable } from './resolvers/browser.js';
import { TtlCache } from './lib/cache.js';

const NOISE = /(google|gstatic|cloudflare|cloudfront|sentry|doubleclick|facebook|analytics|googletagmanager|jsdelivr|unpkg|bootstrapcdn|fontawesome|discord|twitter|instagram|youtube|tiktok)/i;

export class BypassError extends Error {
  constructor(message, code = 'BYPASS_FAILED', status = 422) { super(message); this.code = code; this.status = status; }
}


const GATE_DOMAINS = /(linkvertise|link-hub\.net|link-target\.net|link-center\.net|link-to\.net|direct-link\.net|up-to-down\.net|file-upload\.net|work\.ink|loot-link|lootlinks|sub2unlock|sub2get|rekonise|adfoc|shorte\.st|exe\.io|cuty\.io|boost\.ink|mboost\.me|letsboost|socialwolvez|linkunlocker|link2unlock|vplink|shrinkme|quickgate|linkgec)/i;

function isProviderHost(candidate, provider) {
  try {
    const host = new URL(candidate).hostname.replace(/^www\./, '');
    if (GATE_DOMAINS.test(host)) return true;
    return (provider.domains || []).some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export class BypassEngine {
  constructor({ cache = new TtlCache({ ttlMs: config.cacheTtlMs, max: config.cacheMax }) } = {}) {
    this.cache = cache;
  }

  cacheKey(url) {
    return url.toString().replace(/#.*$/, '');
  }

  async run(rawInput, { emit = () => {}, nocache = false, signal } = {}) {
    const started = Date.now();
    let url;
    try { url = normalizeInputUrl(rawInput); }
    catch (error) { throw new BypassError(error.message, error.code || 'INVALID_URL', 400); }

    const key = this.cacheKey(url);
    if (!nocache) {
      const cached = this.cache.get(key);
      if (cached) { emit('cache', 'Served from cache'); return { ...cached, cached: true, durationMs: Date.now() - started }; }
    }

    const provider = detectProvider(url);
    emit('detect', provider ? `Detected ${provider.name} (${provider.tier} tier)` : 'No specific provider detected', { provider: provider?.id || null });

    const skip = new Set([url.hostname, ...(provider?.domains || [])]);
    const hops = [];
    const finish = (result) => {
      const payload = {
        ok: true,
        input: url.toString(),
        provider: provider ? { id: provider.id, name: provider.name, kind: provider.kind, tier: provider.tier } : null,
        result,
        hops,
        durationMs: Date.now() - started
      };
      this.cache.set(key, payload);
      return payload;
    };

    // 1. Input already points at a paste host
    if (isPasteUrl(url.toString()) || provider?.kind === 'paste') {
      try {
        const paste = await extractPaste(url.toString(), { emit });
        emit('done', 'Paste extracted');
        return finish(paste);
      } catch (error) {
        throw new BypassError(error.message, error.code || 'PASTE_FAILED');
      }
    }

    // 2. Documented provider API (fast path)
    if (provider) {
      const api = await tryApiAttempts(provider.id, url.toString(), { emit, skip: [...skip] });
      if (api) {
        emit('resolved', `Resolved through ${api.via}`);
        hops.push({ from: url.toString(), to: api.url, status: 'api', via: api.via });
        return finish(await this.finalize(api.url, { emit, hops }));
      }
    }

    // 2b. wrappers that carry the destination in the query string
    const WRAPPER_KEYS = ['url', 'q', 'u', 'target', 'dest', 'destination', 'redirect', 'redirect_url', 'to', 'link', 'goto', 'out'];
    for (const key of WRAPPER_KEYS) {
      const value = url.searchParams.get(key);
      if (!value || !/^https?:\/\//i.test(value)) continue;
      if (value === url.toString()) continue;
      emit('extract', `Destination unwrapped from the ?${key}= parameter`);
      hops.push({ from: url.toString(), to: value, status: 'param' });
      return finish(await this.finalize(value, { emit, hops }));
    }

    // 3. Generic redirect + page analysis chain
    let current = url.toString();
    let lastBody = '';
    const visited = new Set([url.toString()]);
    for (let hop = 0; hop < config.maxHops; hop++) {
      let res;
      try {
        emit('fetch', `Opening ${new URL(current).hostname}${hop ? ` (hop ${hop + 1})` : ''}`);
        res = await fetchOnce(current, { signal, headers: hop ? { referer: new URL(current).origin } : {} });
      } catch (error) {
        if (error instanceof UnsafeUrlError) throw new BypassError(error.message, 'UNSAFE_URL', 400);
        throw new BypassError(`Could not reach ${new URL(current).hostname}: ${error.message}`, 'NETWORK_ERROR', 502);
      }
      if (res.status >= 300 && res.status < 400 && res.location) {
        const next = absolutize(res.location, current);
        if (!next) break;
        if (visited.has(next)) { emit('redirect', 'Loop detected, stopping the chain'); break; }
        visited.add(next);
        hops.push({ from: current, to: next, status: res.status });
        emit('redirect', `${res.status} → ${new URL(next).hostname}`, { status: res.status });
        current = next;
        continue;
      }
      if (!res.ok) {
        if (res.status === 403 || res.status === 429) throw new BypassError(`${new URL(current).hostname} blocked the request (${res.status}).`, 'BLOCKED', 502);
        if (res.status === 404) throw new BypassError('Link not found (404).', 'NOT_FOUND', 404);
        throw new BypassError(`${new URL(current).hostname} answered ${res.status}.`, 'UPSTREAM_ERROR', 502);
      }
      if (/^application\/json/.test(res.contentType)) {
        const destination = findJsonKeys(res.body, current) || findScriptJson(res.body, current);
        if (destination) {
          hops.push({ from: current, to: destination, status: 'json' });
          emit('extract', 'Destination found in JSON response');
          current = destination;
          continue;
        }
        return finish({ type: 'json', source: current, content: res.body.slice(0, 200000), title: 'JSON response' });
      }
      lastBody = res.body;
      const destination = this.analyze(res.body, current, [...skip]);
      if (destination && destination !== current) {
        hops.push({ from: current, to: destination, status: 'page' });
        emit('extract', 'Destination found in page source');
        current = destination;
        continue;
      }
      break;
    }

    // 4. Final target: paste or plain page
    if (current !== url.toString() && isPasteUrl(current)) {
      try {
        const paste = await extractPaste(current, { emit });
        return finish(paste);
      } catch { /* fall through to page content */ }
    }
    // a bounce back onto the provider's own gate is not a destination
    const backOnProvider = provider && isProviderHost(current, provider);
    if (current !== url.toString() && !backOnProvider) {
      emit('done', `Resolved to ${new URL(current).hostname}`);
      return finish({ type: 'link', url: current, destination: current, provider: provider?.name || new URL(current).hostname });
    }

    // 5. Nothing found: try the headless engine when the provider needs it
    if (provider?.tier === 'browser' && config.browserEngine !== 'off') {
      emit('browser', 'Trying the headless engine');
      const result = await browserResolve(url.toString(), { emit });
      if (result.ok) {
        hops.push({ from: url.toString(), to: result.url, status: 'browser' });
        return finish(await this.finalize(result.url, { emit, hops }));
      }
      const code = result.code === 'BROWSER_UNAVAILABLE' ? 'BROWSER_UNAVAILABLE' : result.code === 'CAPTCHA' ? 'CAPTCHA' : 'NO_DESTINATION';
      throw new BypassError(result.message || 'The destination is behind a JavaScript gate.', code, 422);
    }

    // 6. Nothing to unwrap: a plain link is already the destination
    if (!provider || provider.tier === 'direct' || provider.tier === 'unsupported') {
      return finish({ type: 'link', url: current, destination: current, note: 'This link does not redirect. It is already the destination.' });
    }

    // 7. Last resort: readable page content
    if (lastBody && looksLikePaste(lastBody)) {
      return finish({ type: 'text', source: url.toString(), content: lastBody.slice(0, 200000), title: 'Page content' });
    }
    throw new BypassError('No destination found. The link may be expired, protected by a captcha, or unsupported.', 'NO_DESTINATION', 422);
  }

  analyze(html, base, skip) {
    // Strong signals: an explicit redirect declared by the page itself.
    const strong =
      findMetaRefresh(html, base) ||
      findJsRedirect(html, base) ||
      findScriptJson(html, base) ||
      findJsonKeys(html, base);
    if (strong && strong !== base) return strong;
    // Weak signals: only trust links that leave the provider's own host.
    const weakSkip = skip.filter((entry) => !base.includes(entry));
    const weak =
      findDataAttributes(html, base) ||
      findEncodedParams(base, base) ||
      findActionAnchor(html, base, weakSkip) ||
      findAnchors(html, base, weakSkip);
    return weak && weak !== base ? weak : null;
  }

  async finalize(destination, { emit, hops }) {
    if (isPasteUrl(destination)) {
      try {
        const paste = await extractPaste(destination, { emit });
        return paste;
      } catch { /* return the link instead */ }
    }
    emit('done', `Resolved to ${new URL(destination).hostname}`);
    return { type: 'link', url: destination, destination, provider: new URL(destination).hostname };
  }

  async capabilities() {
    const browser = await browserAvailable();
    return { browserEngine: config.browserEngine, browserReady: browser };
  }
}

export const engine = new BypassEngine();
