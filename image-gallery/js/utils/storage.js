/**
 * Resilient localStorage wrapper that protects against private-browsing quota
 * errors, blocked storage policies, or corrupted JSON payloads.
 */
export function readStorage(key, fallbackValue) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallbackValue;
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}