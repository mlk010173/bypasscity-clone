import { config } from '../config.js';
import { existsSync } from 'node:fs';
import { fetchOnce } from '../lib/net.js';

let enginePromise = null;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
].filter(Boolean);

// hosts that are never a destination: trackers, ad networks, CDNs, captchas
const NOISE = /(google|gstatic|googleapis|cloudflare|sentry|doubleclick|facebook|fbcdn|analytics|googletagmanager|googlesyndication|jsdelivr|unpkg|cdnjs|hcaptcha|recaptcha|turnstile|hotjar|newrelic|segment|adservice|amazon-adsystem|taboola|outbrain|propellerads|popads|onclickads|mgid|revcontent|cloudfront|akamai|fastly|exponential|adnxs|rubicon|pubmatic|criteo|smartadserver|33across|sharethrough|teads|yieldmo|indexww|casalemedia|openx|sovrn|gumgum|spotx|districtm|bidswitch|adform|tremor|unrulymedia|loopme|imagedelivery|cloudflarestream|imgix|imgbb|giphy|tenor|unsplash|pexels|shutterstock|istockphoto|gettyimages|chargebee|stripe)/i;
// ad-link gate domains: the page you are already on, never the destination
const GATE_HOSTS = /(linkvertise|link-hub\.net|link-target\.net|link-center\.net|link-to\.net|direct-link\.net|up-to-down\.net|file-upload\.net|work\.ink|loot-link|lootlinks|sub2unlock|sub2get|rekonise|adfoc|shorte\.st|exe\.io|cuty\.io|boost\.ink|mboost\.me|letsboost|socialwolvez|linkunlocker|link2unlock|vplink|shrinkme|quickgate|linkgec|bstshrt|mavenlinks|lockr\.to|sub1s|tinylink\.onl|empebau|egirls|leasurepartment|fusedgt)/i;
const ASSET = /\.(png|jpe?g|gif|svg|webp|ico|bmp|woff2?|ttf|eot|css|m?js|map)(\?|$)/i;
const DOWNLOAD = /\.(zip|rar|7z|pdf|apk|exe|msi|dmg|tar|gz|txt|json|mp4|mkv|avi|ipa|deb|iso)(\?|$)/i;
const ACTION_TEXT = /(continue|get\s*(access|link)|unlock|proceed|skip\s*ad|i'?m\s*not\s*a\s*robot|click\s*here|verify|start|go\s*to|download|access|free\s*access|next|claim|open)/i;
const SOURCE_WEIGHT = { nav: 10, json: 6, dom: 4, html: 0 };

const GOOD_TYPE = /^(text\/html|text\/plain|application\/pdf|application\/zip|application\/octet-stream|application\/json|application\/x-|application\/vnd|binary\/octet-stream)/i;
const BAD_TYPE = /^(image\/|video\/|audio\/|font\/|text\/css|application\/javascript)/i;

async function loadEngine() {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    for (const name of ['playwright-core', 'playwright']) {
      try {
        const mod = await import(name);
        const chromium = mod.chromium || mod.default?.chromium;
        if (chromium) return { chromium };
      } catch { /* next */ }
    }
    return null;
  })();
  return enginePromise;
}

function chromePath() {
  return CHROME_CANDIDATES.find((candidate) => {
    try { return existsSync(candidate); } catch { return false; }
  });
}

export async function browserAvailable() {
  if (config.browserEngine === 'off') return false;
  const engine = await loadEngine();
  return Boolean(engine?.chromium);
}

export async function browserInfo() {
  const engine = await loadEngine();
  if (!engine?.chromium) return { available: false, engine: null };
  return { available: true, engine: 'playwright', executablePath: chromePath() || 'bundled' };
}

async function verifyCandidate(candidate) {
  try {
    const res = await fetchOnce(candidate, { timeoutMs: 8000 });
    if (res.status === 404 || res.status === 410) return false;
    const type = res.contentType || '';
    if (BAD_TYPE.test(type)) return false;
    if (type && !GOOD_TYPE.test(type)) return false;
    return true;
  } catch {
    return false;
  }
}

function score(candidate, startHosts, source) {
  let value = SOURCE_WEIGHT[source] ?? 0;
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.replace(/^www\./, '');
    if (startHosts.has(host)) return -1000;
    if (NOISE.test(host)) return -1000;
    if (GATE_HOSTS.test(host)) value -= 60;
    if (ASSET.test(parsed.pathname) || ASSET.test(parsed.search)) value -= 40;
    if (/(logo|sprite|favicon|static|assets|cdn|img|images|thumb|banner)/i.test(host)) value -= 15;
    if (DOWNLOAD.test(parsed.pathname)) value += 10;
    if (parsed.pathname === '/' && !parsed.search) value -= 4;
    value += Math.min(parsed.pathname.length, 40) / 12;
    if (parsed.search.length > 4) value += 1;
    if (/(discord|twitter|x\.com|youtube|github|telegram|instagram|tiktok|mediafire|mega|drive\.google|dropbox|gofile|pixeldrain)/i.test(host)) value += 2;
  } catch {
    return -1000;
  }
  return value;
}

/**
 * Headless engine for providers whose destination only appears after the page's
 * JavaScript gates run (linkvertise, shorte.st, exe.io, boost.ink, ...).
 * Uses playwright-core with the system Chrome, so nothing heavy is downloaded.
 */
export async function browserResolve(url, { emit = () => {}, timeoutMs } = {}) {
  const engine = await loadEngine();
  if (!engine?.chromium) {
    return { ok: false, code: 'BROWSER_UNAVAILABLE', message: 'Headless engine is not installed. Run: npm i playwright-core in server/' };
  }

  const budget = timeoutMs || config.browserTimeoutMs;
  const start = new URL(url);
  const startHosts = new Set([start.hostname.replace(/^www\./, '')]);
  const found = new Map();

  const add = (candidate, source = 'html') => {
    if (!candidate || typeof candidate !== 'string') return;
    const clean = candidate.replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
    if (!/^https?:\/\//i.test(clean)) return;
    const value = score(clean, startHosts, source);
    if (value <= -999) return;
    if (!found.has(clean) || found.get(clean) < value) found.set(clean, value);
  };

  const bestCandidate = () => {
    const ranked = [...found.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
    return ranked.length ? ranked[0][0] : null;
  };

  let browser;
  try {
    browser = await engine.chromium.launch({
      headless: true,
      executablePath: chromePath(),
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--no-first-run',
        '--window-size=1366,900'
      ]
    });
  } catch (error) {
    return { ok: false, code: 'BROWSER_ERROR', message: `Could not start Chrome: ${error.message}` };
  }

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    viewport: { width: 1366, height: 900 },
    locale: 'en-US',
    timezoneId: 'America/New_York',
    extraHTTPHeaders: { 'Accept-Language': 'en-US,en;q=0.9' }
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
    Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
    window.chrome = window.chrome || { runtime: {} };
  });

  const watch = (page) => {
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) add(frame.url(), 'nav');
    });
    page.on('response', async (response) => {
      try {
        const type = response.headers()['content-type'] || '';
        if (!/json|text\/plain/.test(type)) return;
        const kind = response.request().resourceType();
        if (kind !== 'xhr' && kind !== 'fetch') return;
        const body = await response.text();
        const keyed = body.match(/"(?:url|destination|target|dest|link|long_url|unlock_url|destinationUrl|redirect|redirect_url|final_url|href)"\s*:\s*"(https?:[^"]+)"/gi) || [];
        keyed.forEach((pair) => {
          const value = pair.replace(/^"[^"]+"\s*:\s*"/, '').replace(/"$/, '');
          add(value.replace(/\\\//g, '/'), 'json');
        });
      } catch { /* ignore */ }
    });
  };

  context.on('page', (popup) => watch(popup));
  const page = await context.newPage();
  watch(page);

  const deadline = Date.now() + budget;
  let rounds = 0;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.min(budget, 25000) });
    emit('browser', 'Page loaded, working through the gates');

    while (Date.now() < deadline) {
      const pages = context.pages();
      // 1. real action targets in the top document (never script text: that is ads)
      for (const current of pages) {
        const harvested = await current.evaluate((actionPattern) => {
          const regex = new RegExp(actionPattern, 'i');
          const out = [];
          const visible = (node) => {
            const style = getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 8 && rect.height > 8;
          };
          document.querySelectorAll('a[href]').forEach((node) => {
            const href = node.getAttribute('href') || '';
            if (!/^https?:\/\//i.test(href) || !visible(node)) return;
            const label = (node.innerText || node.getAttribute('aria-label') || '').trim();
            if (regex.test(label) || /\.(zip|rar|7z|pdf|apk|exe|dmg|tar|gz|txt|mp4|mkv)(\?|$)/i.test(href)) out.push(href);
          });
          document.querySelectorAll('meta[http-equiv="refresh"]').forEach((node) => {
            const match = (node.getAttribute('content') || '').match(/url=(.+)$/i);
            if (match) out.push(match[1].trim());
          });
          document.querySelectorAll('form[action]').forEach((node) => {
            const action = node.getAttribute('action') || '';
            if (/^https?:\/\//i.test(action)) out.push(action);
          });
          return out;
        }, ACTION_TEXT.source).catch(() => []);
        harvested.forEach((value) => add(value, 'dom'));
        add(current.url(), 'nav');
      }

      // 2. a verified destination wins immediately
      const candidate = bestCandidate();
      if (candidate && (await verifyCandidate(candidate))) {
        emit('browser', `Destination verified after ${rounds} gate step(s)`);
        return { ok: true, url: candidate, via: 'headless-browser' };
      }

      // 3. otherwise push the gate forward: click the most likely button on each page
      let clicked = false;
      for (const current of pages) {
        const didClick = await current.evaluate((actionPattern) => {
          const regex = new RegExp(actionPattern, 'i');
          const nodes = [...document.querySelectorAll('button, a, div[role="button"], input[type="submit"], .btn')];
          const rank = (node) => {
            const label = (node.innerText || node.value || node.getAttribute('aria-label') || '').trim();
            if (label.length < 3 || label.length > 60) return -1;
            const style = getComputedStyle(node);
            if (style.visibility === 'hidden' || style.display === 'none') return -1;
            if (node.getBoundingClientRect().width < 20) return -1;
            if (/get\s*access|continue|get\s*link|unlock|proceed|download|claim/i.test(label)) return 3;
            if (/skip|verify|start|open|next|access/i.test(label)) return 2;
            if (regex.test(label)) return 1;
            return -1;
          };
          const target = nodes.map((node) => [node, rank(node)]).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
          if (!target) return false;
          target.scrollIntoView({ block: 'center' });
          target.click();
          return true;
        }, ACTION_TEXT.source).catch(() => false);
        if (didClick) clicked = true;
      }
      rounds += 1;
      if (clicked) emit('browser', `Gate step ${rounds}: clicked through`);
      await page.waitForTimeout(clicked ? 2500 : 1500);
      if (rounds >= 12) break;
    }

    // 4. last pass over whatever is left
    for (const current of context.pages()) add(current.url(), 'nav');
    const ranked = [...found.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
    for (const [candidate] of ranked.slice(0, 8)) {
      if (await verifyCandidate(candidate)) {
        emit('browser', `Destination verified after ${rounds} gate step(s)`);
        return { ok: true, url: candidate, via: 'headless-browser' };
      }
    }

    const html = await page.content().catch(() => '');
    const blocked = /(hcaptcha|recaptcha|turnstile|cf-challenge|just a moment|checking your browser|verify you are human)/i.test(html);
    return {
      ok: false,
      code: blocked ? 'CAPTCHA' : 'NO_DESTINATION',
      message: blocked
        ? 'The provider is asking for an interactive captcha. Open the link in your browser or use the userscript.'
        : 'The page never exposed a real destination link.'
    };
  } catch (error) {
    return { ok: false, code: 'BROWSER_ERROR', message: error.message };
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}
