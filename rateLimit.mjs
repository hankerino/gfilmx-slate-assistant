// A fixed window rate limit per visitor address, in memory: 60 MCP requests a minute. One chat answer takes a
// few requests (the tool list, then one call per tool the model asks for), so a visitor never meets it.

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 60;
// The addresses kept at most, so a flood of new addresses cannot grow the map without end.
const MAX_ADDRESSES = 10_000;

const windows = new Map();

export function allowRequest(address, now = Date.now()) {
  const key = address ?? 'unknown';
  const current = windows.get(key);
  if (!current || now - current.start >= WINDOW_MS) {
    if (windows.size >= MAX_ADDRESSES) {
      windows.clear();
    }
    windows.set(key, { start: now, count: 1 });
    return true;
  }
  current.count += 1;
  return current.count <= MAX_REQUESTS;
}

export function resetRateLimit() {
  windows.clear();
}
