import { config } from '../config.js';

let playwrightPromise = null;
export async function browserAvailable() {
  if (config.browserEngine === 'off') return false;
  if (!playwrightPromise) {
    playwrightPromise = import('playwright')
      .then((mod) => mod.chromium)
      .catch(() => null);
  }
  return Boolean(await playwrightPromise);
}

/**
 * Optional headless engine for providers whose destination only exists after
 * JavaScript/anti-bot gates run (linkvertise, shorte.st, most ad-links).
 * Enable with BROWSER_ENGINE=auto and `npm i playwright` in server/.
 */
export async function browserResolve(url, { emit = () => {} } = {}) {
  const chromium = await browserAvailable();
  if (!chromium) return { ok: false, code: 'BROWSER_UNAVAILABLE', message: 'Headless engine is not installed (npm i playwright in server/).' };
  emit('browser', 'Starting headless browser');
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();
  const startHost = new URL(url).hostname;
  const found = [];
  const consider = (candidate) => {
    if (!candidate || typeof candidate !== 'string') return;
    if (!/^https?:\/\//i.test(candidate)) return;
    try {
      const host = new URL(candidate).hostname;
      if (host === startHost) return;
      if (/(google|gstatic|cloudflare|sentry|doubleclick|facebook|analytics|googletagmanager|jsdelivr|unpkg)/i.test(host)) return;
      found.push(candidate);
    } catch { /* ignore */ }
  };
  page.on('response', async (res) => {
    try {
      const type = res.headers()['content-type'] || '';
      if (!/json|text/.test(type)) return;
      if (res.url().endsWith('.js') || res.url().endsWith('.css')) return;
      const body = await res.text();
      const m = body.match(/"(?:url|destination|target|unlock_url|destinationUrl|long_url)"\s*:\s*"(https?:[^"]+)"/i);
      if (m) consider(m[1].replace(/\\\//g, '/'));
    } catch { /* ignore */ }
  });
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) consider(frame.url()); });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: config.browserTimeoutMs });
    emit('browser', 'Page loaded, waiting for gates');
    for (let i = 0; i < 6 && !found.length; i++) await page.waitForTimeout(1500);
    const html = await page.content();
    const inline = html.match(/https?:\/\/[^\s"'<>\\]+/g) || [];
    inline.forEach(consider);
    const finalUrl = page.url();
    if (finalUrl && new URL(finalUrl).hostname !== startHost) found.unshift(finalUrl);
    if (!found.length) return { ok: false, code: 'NO_DESTINATION', message: 'The browser ran but no destination was exposed (captcha or extra steps required).' };
    return { ok: true, url: found[0], via: 'headless-browser' };
  } catch (error) {
    return { ok: false, code: 'BROWSER_ERROR', message: error.message };
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}
