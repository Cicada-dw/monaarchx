export function notificationReadKey(userId: string) {
  return `monaarchx_notification_read_${userId || "guest"}`;
}

export function readNotificationIds(userId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(notificationReadKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function markNotificationsRead(userId: string, ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(notificationReadKey(userId), JSON.stringify(ids));
  } catch {
    // Storage can be unavailable in private mode; the UI still updates.
  }
}

export function unreadNotificationCount<T extends { id: string }>(
  userId: string,
  items: T[],
) {
  const read = new Set(readNotificationIds(userId));
  return items.filter((item) => !read.has(item.id)).length;
}