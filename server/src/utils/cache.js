/**
 * Lightweight in-memory TTL cache for expensive read endpoints.
 * Suitable for single-instance deployments; swap for Redis when scaling horizontally.
 */
const store = new Map();

export const cacheGet = (key) => {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
};

export const cacheSet = (key, value, ttlMs = 60_000) => {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
};

export const cacheDel = (key) => store.delete(key);

export const cacheDelPrefix = (prefix) => {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
};

export const cached = async (key, ttlMs, loader) => {
  const hit = cacheGet(key);
  if (hit !== undefined) return hit;
  const value = await loader();
  return cacheSet(key, value, ttlMs);
};
