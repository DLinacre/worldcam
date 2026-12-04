const FAVOURITES_KEY = 'worldcam:favourites:v1';
const RECENT_KEY = 'worldcam:recent:v1';
const THEME_KEY = 'worldcam:theme:v1';
const SPIN_KEY = 'worldcam:spin:v1';

const MAX_RECENT_ITEMS = 30;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or private-browsing error — degrade gracefully
  }
}

export function loadFavourites(): string[] {
  const list = safeReadJson<unknown>(FAVOURITES_KEY, []);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

export function toggleFavouriteId(current: string[], cameraId: string): string[] {
  const exists = current.includes(cameraId);
  const next = exists ? current.filter((id) => id !== cameraId) : [cameraId, ...current];
  safeWriteJson(FAVOURITES_KEY, next);
  return next;
}

export interface RecentCameraEntry {
  id: string;
  viewedAt: string;
}

export function loadRecentlyViewed(): RecentCameraEntry[] {
  const list = safeReadJson<unknown>(RECENT_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is RecentCameraEntry =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as RecentCameraEntry).id === 'string' &&
      typeof (item as RecentCameraEntry).viewedAt === 'string'
  );
}

export function recordRecentlyViewed(
  current: RecentCameraEntry[],
  cameraId: string
): RecentCameraEntry[] {
  const entry: RecentCameraEntry = {
    id: cameraId,
    viewedAt: new Date().toISOString(),
  };
  const next = [entry, ...current.filter((item) => item.id !== cameraId)].slice(
    0,
    MAX_RECENT_ITEMS
  );
  safeWriteJson(RECENT_KEY, next);
  return next;
}

export function clearRecentlyViewed(): RecentCameraEntry[] {
  safeWriteJson(RECENT_KEY, []);
  return [];
}

export type ThemeMode = 'dark' | 'light';

export function loadThemePreference(): ThemeMode {
  const val = safeReadJson<string>(THEME_KEY, 'dark');
  return val === 'light' ? 'light' : 'dark';
}

export function saveThemePreference(mode: ThemeMode): void {
  safeWriteJson(THEME_KEY, mode);
}

export function loadSpinPreference(): boolean {
  const val = safeReadJson<boolean>(SPIN_KEY, false);
  return Boolean(val);
}

export function saveSpinPreference(enabled: boolean): void {
  safeWriteJson(SPIN_KEY, enabled);
}
