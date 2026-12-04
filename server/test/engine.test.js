import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

process.env.ALLOW_PRIVATE_HOSTS = 'true';
process.env.CACHE_TTL_MS = '5000';

const { normalizeInputUrl } = await import('../src/lib/net.js');
const { findMetaRefresh, findJsRedirect, findJsonKeys, findAnchors, findEncodedParams, extractPasteBody } = await import('../src/lib/extract.js');
const { BypassEngine } = await import('../src/engine.js');
const { createChallenge, verifyChallenge } = await import('../src/lib/pow.js');
const { TtlCache } = await import('../src/lib/cache.js');
const { pasteBuilderFor } = await import('../src/resolvers/pastes.js');

let server;
let base;
let port;

before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/r/1') { res.writeHead(301, { location: '/r/2' }); return res.end(); }
    if (url.pathname === '/r/2') { res.writeHead(302, { location: '/final' }); return res.end(); }
    if (url.pathname === '/final') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<h1>done</h1>'); }
    if (url.pathname === '/meta') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<meta http-equiv="refresh" content="0;url=/final">'); }
    if (url.pathname === '/js') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<script>window.location.href="/final";</script>'); }
    if (url.pathname === '/json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ data: { link: { target: { value: '/final' } } } })); }
    if (url.pathname === '/absolute-json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ destination: `http://127.0.0.1:${port}/final` })); }
    if (url.pathname === '/anchor') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<a href="/final">Click here to continue</a>'); }
    if (url.pathname === '/paste') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('hello from a paste'); }
    res.writeHead(404, { 'content-type': 'text/html' }); res.end('<h1>nope</h1>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
  base = `http://127.0.0.1:${port}`;
});

after(() => server.close());

test('normalizeInputUrl accepts hosts and rejects junk', () => {
  assert.equal(normalizeInputUrl('example.com/x').toString(), 'https://example.com/x');
  assert.equal(normalizeInputUrl(' https://a.io/b ').toString(), 'https://a.io/b');
  assert.throws(() => normalizeInputUrl('not a link'), /does not look like a link/);
  assert.throws(() => normalizeInputUrl('ftp://x.io'), /looks like a link|http/);
});

test('extractors find destinations', () => {
  assert.equal(findMetaRefresh('<meta http-equiv="refresh" content="0;url=/final">', 'https://a.io/x'), 'https://a.io/final');
  assert.equal(findJsRedirect('<script>location.replace("/final")</script>', 'https://a.io/x'), 'https://a.io/final');
  assert.equal(findJsonKeys('{"destination":"https://b.io/z"}', 'https://a.io'), 'https://b.io/z');
  assert.equal(findAnchors('<a href="/final">Click here</a>', 'https://a.io/x'), 'https://a.io/final');
  assert.equal(findEncodedParams('https://a.io/x?r=' + Buffer.from('https://c.io/y').toString('base64')), 'https://c.io/y');
  assert.match(extractPasteBody('<html><body><pre>big block of text here</pre></body></html>'), /big block/);
});

test('engine follows redirect chains', async () => {
  const engine = new BypassEngine();
  const result = await engine.run(`${base}/r/1`);
  assert.equal(result.ok, true);
  assert.equal(result.result.type, 'link');
  assert.equal(result.result.url, `${base}/final`);
  assert.equal(result.hops.length, 2);
});

test('engine reads meta refresh, js redirects, json and anchors', async () => {
  const engine = new BypassEngine();
  for (const path of ['/meta', '/js', '/absolute-json', '/anchor']) {
    const result = await engine.run(`${base}${path}`);
    assert.equal(result.result.url, `${base}/final`, path);
  }
});

test('engine caches repeated lookups', async () => {
  const engine = new BypassEngine();
  const first = await engine.run(`${base}/r/1`);
  const second = await engine.run(`${base}/r/1`);
  assert.equal(first.cached, undefined);
  assert.equal(second.cached, true);
});

test('engine surfaces 404 as a friendly error', async () => {
  const engine = new BypassEngine();
  await assert.rejects(() => engine.run(`${base}/missing`), /not found/i);
});

test('paste builders map providers to raw endpoints', () => {
  assert.equal(pasteBuilderFor('https://pastebin.com/abc123').raw('https://pastebin.com/abc123'), 'https://pastebin.com/raw/abc123');
  assert.equal(pasteBuilderFor('https://rentry.co/slug').raw('https://rentry.co/slug'), 'https://rentry.co/slug/raw');
  assert.equal(pasteBuilderFor('https://privatebin.net/?x#key').encrypted, true);
  assert.equal(pasteBuilderFor('https://example.com/x'), null);
});

test('proof of work round trip', () => {
  const challenge = createChallenge();
  const difficulty = challenge.difficulty;
  let nonce = 0;
  while (!crypto.createHash('sha256').update(`${challenge.challenge}${nonce}`).digest('hex').startsWith('0'.repeat(difficulty))) nonce++;
  const payload = { challenge: challenge.challenge, nonce, expires: challenge.expires, signature: challenge.signature };
  assert.equal(verifyChallenge(payload).ok, true);
  assert.equal(verifyChallenge(payload).reason, 'replayed');
  assert.equal(verifyChallenge({ ...payload, challenge: 'other', nonce }).ok, false);
});

test('ttl cache expires entries', async () => {
  const cache = new TtlCache({ ttlMs: 20, max: 2 });
  cache.set('a', 1);
  assert.equal(cache.get('a'), 1);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(cache.get('a'), undefined);
  cache.set('b', 2); cache.set('c', 3); cache.set('d', 4);
  assert.equal(cache.stats().size, 2);
});
