export class TtlCache {
  constructor({ ttlMs = 600000, max = 2000 } = {}) {
    this.ttlMs = ttlMs;
    this.max = max;
    this.map = new Map();
    this.hits = 0;
    this.misses = 0;
  }
  get(key) {
    const row = this.map.get(key);
    if (!row) { this.misses++; return undefined; }
    if (row.expires < Date.now()) { this.map.delete(key); this.misses++; return undefined; }
    this.map.delete(key);
    this.map.set(key, row); // refresh LRU order
    this.hits++;
    return row.value;
  }
  set(key, value, ttlMs = this.ttlMs) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + ttlMs });
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
    return value;
  }
  delete(key) { return this.map.delete(key); }
  clear() { this.map.clear(); }
  stats() { return { size: this.map.size, max: this.max, hits: this.hits, misses: this.misses, hitRate: this.hits + this.misses ? this.hits / (this.hits + this.misses) : 0 }; }
}
