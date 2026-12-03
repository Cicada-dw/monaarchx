const CURRENT_USER_KEY = "monaarchx_current_user_id";
const SCOPED_PREFIX = "monaarchx_user_";

function scopedKeyFor(userId: string, key: string) {
  return `${SCOPED_PREFIX}${userId}__${key}`;
}

function currentUserId() {
  if (typeof window === "undefined") return "server";
  return localStorage.getItem(CURRENT_USER_KEY) || "guest";
}

export function userKey(key: string) {
  if (typeof window === "undefined") return key;
  return scopedKeyFor(currentUserId(), key);
}

function unscopedMonaarchxKeys() {
  const keys: string[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);

    if (
      key &&
      key.startsWith("monaarchx_") &&
      key !== CURRENT_USER_KEY &&
      !key.startsWith(SCOPED_PREFIX)
    ) {
      keys.push(key);
    }
  }

  return keys;
}

/**
 * Call this after Supabase login.
 *
 * The first time we see a logged-in user, we migrate all old unscoped
 * "monaarchx_*" data to that user's private browser namespace.
 * Later users get a clean namespace.
 */
export function setCurrentUserId(userId: string) {
  if (typeof window === "undefined") return;

  const previous = localStorage.getItem(CURRENT_USER_KEY);

  if (previous === userId) return;

  if (!previous) {
    // First real user after the old universal localStorage system:
    // preserve existing prototype data under this user.
    for (const key of unscopedMonaarchxKeys()) {
      const value = localStorage.getItem(key);
      if (value !== null) {
        localStorage.setItem(scopedKeyFor(userId, key), value);
      }
    }
  }

  // Remove old universal keys so future users cannot inherit them.
  for (const key of unscopedMonaarchxKeys()) {
    localStorage.removeItem(key);
  }

  localStorage.setItem(CURRENT_USER_KEY, userId);
}

export function userGet(key: string) {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(userKey(key));
}

export function userSet(key: string, value: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(userKey(key), value);
}

export function userRemove(key: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(userKey(key));
}