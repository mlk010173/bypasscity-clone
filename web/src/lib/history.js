const KEY = 'bc.history.v1';
const MAX = 24;

export function readHistory() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

export function pushHistory(entry) {
  const rows = readHistory().filter((row) => row.input !== entry.input);
  rows.unshift({ ...entry, at: Date.now() });
  const trimmed = rows.slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(trimmed)); } catch { /* storage full */ }
  return trimmed;
}

export function clearHistory() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  return [];
}

export const readPref = (key, fallback) => {
  try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); } catch { return fallback; }
};
export const writePref = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
};
