import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raw = JSON.parse(readFileSync(fileURLToPath(new URL('./registry.generated.json', import.meta.url)), 'utf8'));

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Dedicated resolvers shipped with this build. Anything not listed falls back
 *  to the generic chain resolver or the optional headless engine. */
export const RESOLVER_TIERS = {
  linkvertise: { tier: 'browser', note: 'Public publisher API is closed; needs the headless engine.' },
  'work-ink': { tier: 'server', note: 'Static JSON/HTML destination extraction.' },
  'lootlinks': { tier: 'server', note: 'LootLabs public link API.' },
  'rekonise': { tier: 'server', note: 'Rekonise social-unlock API.' },
  'adfoc-us': { tier: 'server', note: 'Destination embedded in the landing page.' },
  'lockr-to': { tier: 'server', note: 'Lockr direct resolver API.' },
  'shorte-st': { tier: 'browser', note: 'Token protected, needs the headless engine.' },
  'exe-io': { tier: 'browser', note: 'Residential browser resolver in the original.' },
  'bstshrt': { tier: 'server', note: 'Server-side page extraction.' },
  'boostylink': { tier: 'server', note: 'Server-side page extraction.' },
  'sub2get': { tier: 'server', note: 'Form/JSON resolver.' },
  'sub2unlock-me': { tier: 'server', note: 'Form/JSON resolver.' },
  'sub2unlock-com': { tier: 'server', note: 'Form/JSON resolver.' },
  'sub2unlock-net': { tier: 'server', note: 'Form/JSON resolver.' },
  'subfinal': { tier: 'server', note: 'Form/JSON resolver.' },
  'vplink-in': { tier: 'browser', note: 'Article flow, needs a browser.' },
  'cutty': { tier: 'browser', note: 'Ad-link resolver with JS gates.' },
  'mboost-me': { tier: 'browser', note: 'JS gates.' },
  'letsboost': { tier: 'browser', note: 'JS gates.' },
  'quickgate': { tier: 'browser', note: 'JS gates.' },
  'linkgec': { tier: 'browser', note: 'JS gates.' },
  'shrinkme-click': { tier: 'browser', note: 'JS gates.' },
  'ad-maven': { tier: 'browser', note: 'JS gates.' },
  'boost-ink': { tier: 'browser', note: 'JS gates.' },
  'boostfusedgt': { tier: 'browser', note: 'JS gates.' },
  'leasurepartment-xyz': { tier: 'browser', note: 'JS gates.' },
  'linkunlocker-com': { tier: 'browser', note: 'JS gates.' },
  'link2unlock-com': { tier: 'browser', note: 'JS gates.' },
  'socialwolvez-com': { tier: 'browser', note: 'JS gates.' },
  'sub1s-com': { tier: 'browser', note: 'JS gates.' },
  'tinylink-onl': { tier: 'browser', note: 'JS gates.' },
  'dragonslayer': { tier: 'unsupported', note: 'No public entry point.' },
  'empebau-eu': { tier: 'browser', note: 'JS gates.' },
  'egirls-wtf': { tier: 'browser', note: 'JS gates.' },
  'google-url': { tier: 'direct', note: 'Plain redirect.' },
  'tinyurl-com': { tier: 'direct', note: 'Plain redirect.' },
  'bit-ly': { tier: 'direct', note: 'Plain redirect.' },
  'is-gd': { tier: 'direct', note: 'Plain redirect + expand API.' },
  'v-gd': { tier: 'direct', note: 'Plain redirect + expand API.' },
  'rebrand-ly': { tier: 'direct', note: 'Plain redirect.' },
  'bstlar-com': { tier: 'server', note: 'Page extraction.' },
  'mavenlinks': { tier: 'server', note: 'Page extraction.' },
  'razlinks': { tier: 'server', note: 'Page extraction.' },
  'base-resolver': { tier: 'direct', note: 'Generic redirect.' },
  'params-resolver': { tier: 'direct', note: 'URL parameter extraction.' },
  'redirect-resolver': { tier: 'direct', note: 'Generic redirect.' },
  'location-redirect': { tier: 'direct', note: 'Generic redirect.' },
  'justpaste-it-redirect': { tier: 'server', note: 'Paste extraction.' }
};

const PASTE_NAMES = new Set(['Pastebin', 'Rentry', 'Rentry.xyz', 'JustpasteIt', 'Justpaste.it Redirect', 'Telegraph', 'GitHub Gist', 'Hastebin', 'ControlC', 'Pastefy', 'aNotepad', 'Pastelink', 'PrivateBin', 'Pastesite', 'PasteLua', 'EcoDevs', 'Paste Work Ink', 'RazPaste', 'PasterSo', 'Bstlar', 'PasteDrop', 'Leakutopia', 'LeaksLinks', 'Goldpaster', 'Pasteso', 'LinkDirect', 'n0paste', 'PasteFlash', 'Pasteory', 'Pasteva', 'PasteView', 'Leaked.tools', 'Thpaste', 'Vaultlinks']);

export const providers = raw.map((p) => {
  const id = slug(p.name);
  const meta = RESOLVER_TIERS[id];
  const kind = PASTE_NAMES.has(p.name) ? 'paste' : p.kind;
  const tier = meta?.tier || (kind === 'paste' ? 'server' : kind === 'shortener' ? 'direct' : 'browser');
  return { id, name: p.name, domains: p.domains.map((d) => d.toLowerCase()), kind, tier, note: meta?.note || p.comment || '' };
});

const byDomain = new Map();
for (const p of providers) for (const d of p.domains) byDomain.set(d, p);

export function detectProvider(url) {
  const parsed = url instanceof URL ? url : new URL(url);
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const direct = byDomain.get(host) || byDomain.get('www.' + host);
  if (direct) return direct;
  const parts = host.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join('.');
    if (byDomain.has(candidate)) return byDomain.get(candidate);
  }
  return null;
}

export function providerSummary() {
  const counts = providers.reduce((acc, p) => { acc[p.tier] = (acc[p.tier] || 0) + 1; return acc; }, {});
  return { total: providers.length, tiers: counts };
}
