import { fetchOnce } from '../lib/net.js';
import { deepFindUrl, safeJson } from '../lib/extract.js';

const PICK = (obj) =>
  deepFindUrl(obj, { keys: ['url', 'destination', 'target', 'unlock_url', 'destinationUrl', 'long_url', 'link', 'value'] }) || null;

const pathId = (url, pattern) => {
  const m = new URL(url).pathname.match(pattern);
  return m ? m[1] : null;
};

/**
 * Documented public endpoints used before falling back to page parsing.
 * Each attempt is tried in order; the first destination wins.
 */
export const API_ATTEMPTS = {
  rekonise: (url) => {
    const id = pathId(url, /^\/(?:s\/)?([A-Za-z0-9_-]+)/);
    return id ? [{ url: `https://api.rekonise.com/socialunlocks/${id}`, pick: PICK }] : [];
  },
  'lootlinks': (url) => {
    const id = pathId(url, /^\/(?:link\/)?([A-Za-z0-9_-]+)/);
    return id
      ? [
          { url: `https://api.lootlabs.gg/api/public/v1/links/${id}`, pick: PICK },
          { url: `https://loot-link.com/api/v1/links/${id}`, pick: PICK }
        ]
      : [];
  },
  'work-ink': (url) => {
    const id = pathId(url, /^\/([A-Za-z0-9_-]+)/);
    return id ? [{ url: `https://work.ink/api/v1/link/${id}`, pick: PICK }] : [];
  },
  'lockr-to': (url) => {
    const id = pathId(url, /^\/([A-Za-z0-9_-]+)/);
    return id
      ? [
          { url: `https://lockr.to/api/link/${id}`, pick: PICK },
          { url: `https://api.lockr.to/link/${id}`, pick: PICK }
        ]
      : [];
  },
  'is-gd': (url) => [{ url: `https://is.gd/expand.php?shorturl=${encodeURIComponent(url)}&format=json`, pick: (j) => j?.url || null }],
  'v-gd': (url) => [{ url: `https://v.gd/expand.php?shorturl=${encodeURIComponent(url)}&format=json`, pick: (j) => j?.url || null }]
};

export async function tryApiAttempts(providerId, url, { emit = () => {}, skip = [] } = {}) {
  const build = API_ATTEMPTS[providerId];
  if (!build) return null;
  for (const attempt of build(url)) {
    try {
      emit('api', `Trying ${new URL(attempt.url).hostname} API`);
      const res = await fetchOnce(attempt.url, { headers: { accept: 'application/json' } });
      if (!res.ok) continue;
      const parsed = safeJson(res.body);
      if (!parsed) continue;
      const destination = attempt.pick(parsed);
      if (destination && !skip.some((s) => destination.includes(s))) return { url: destination, via: new URL(attempt.url).hostname };
    } catch { /* try next */ }
  }
  return null;
}
