import { fetchOnce, absolutize } from '../lib/net.js';
import { extractPasteBody, safeJson, decodeEntities } from '../lib/extract.js';

const idOf = (url, index = -1) => {
  const parts = new URL(url).pathname.split('/').filter(Boolean);
  const raw = index < 0 ? parts.at(index) : parts[index];
  return (raw || '').replace(/\.(txt|html?)$/i, '');
};

/** Paste providers with a stable raw/API endpoint. */
export const PASTE_BUILDERS = [
  { host: /(^|\.)pastebin\.com$/, raw: (u) => `https://pastebin.com/raw/${idOf(u, 0)}`, label: 'Pastebin' },
  { host: /(^|\.)rentry\.(co|org|xyz)$/, raw: (u) => `${new URL(u).origin}/${idOf(u, 0)}/raw`, label: 'Rentry' },
  { host: /(^|\.)hastebin\.(com|dev)$/, raw: (u) => `https://hastebin.com/raw/${idOf(u, 0)}`, label: 'Hastebin' },
  { host: /(^|\.)hasteb\.in$/, raw: (u) => `https://hasteb.in/raw/${idOf(u, 0)}`, label: 'Hastebin' },
  { host: /(^|\.)pastefy\.app$/, raw: (u) => `https://pastefy.app/api/v2/paste/${idOf(u, 0)}`, label: 'Pastefy', json: (j) => j?.content },
  { host: /(^|\.)gist\.github\.com$/, raw: (u) => `https://api.github.com/gists/${idOf(u, 0)}`, label: 'GitHub Gist', json: (j) => Object.values(j?.files || {}).map((f) => f.content).join('\n\n') || null, title: (j) => j?.description || null },
  { host: /(^|\.)privatebin\.net$/, encrypted: true, label: 'PrivateBin' },
  { host: /(^|\.)justpaste\.it$/, page: true, label: 'JustPaste.it' },
  { host: /(^|\.)telegra\.ph$/, page: true, label: 'Telegraph' },
  { host: /(^|\.)controlc\.com$/, page: true, label: 'ControlC' },
  { host: /(^|\.)pastelink\.net$/, page: true, label: 'Pastelink' },
  { host: /(^|\.)pastesite\.(com|org)$/, page: true, label: 'Pastesite' },
  { host: /(^|\.)pasteso\.com$/, page: true, label: 'Pasteso' },
  { host: /(^|\.)anotepad\.com$/, page: true, label: 'aNotepad' },
  { host: /(^|\.)n0paste\./i, page: true, label: 'n0paste' },
  { host: /(^|\.)thpaste\./i, page: true, label: 'Thpaste' }
];

export function pasteBuilderFor(url) {
  let host;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return null; }
  return PASTE_BUILDERS.find((b) => b.host.test(host)) || null;
}

export function isPasteUrl(url) {
  return Boolean(pasteBuilderFor(url));
}

/** Fetch a paste and return its body. Never throws for "expected" failures. */
export async function extractPaste(url, { emit = () => {} } = {}) {
  const builder = pasteBuilderFor(url);
  const label = builder?.label || new URL(url).hostname;
  if (builder?.encrypted) {
    return {
      type: 'paste',
      source: url,
      provider: label,
      title: 'Encrypted paste',
      content: 'This paste is end-to-end encrypted in the browser (PrivateBin). The decryption key lives in the URL fragment, which is never sent to a server, so a server-side bypass cannot decrypt it. Open the original link to read it.',
      encrypted: true
    };
  }
  const target = builder?.raw ? builder.raw(url) : url;
  emit('paste', `Reading ${label} paste`);
  const res = await fetchOnce(target, { headers: { accept: 'text/plain,text/html,application/json' } });
  if (!res.ok) throw Object.assign(new Error(`${label} answered ${res.status}`), { code: 'PASTE_HTTP' });
  let content = res.body;
  let title = null;
  if (builder?.json) {
    const parsed = safeJson(res.body);
    content = builder.json(parsed) || '';
    title = builder.title?.(parsed) || null;
  }
  if (!content || (builder?.page && /<html/i.test(content))) content = extractPasteBody(content || res.body);
  content = decodeEntities(String(content)).replace(/\r\n/g, '\n').trim();
  if (!content) throw Object.assign(new Error('Empty paste'), { code: 'PASTE_EMPTY' });
  const firstLine = content.split('\n').find((l) => l.trim());
  return {
    type: 'paste',
    source: url,
    provider: label,
    title: title || (firstLine ? firstLine.slice(0, 80) : null),
    content,
    lines: content.split('\n').length,
    bytes: Buffer.byteLength(content, 'utf8')
  };
}
