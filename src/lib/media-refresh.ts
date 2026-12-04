/**
 * Shared media refresh, cache-busting, backoff, and timestamp formatting utilities
 * for CameraViewerModal and LiveWallView.
 */

const MAX_BACKOFF_MS = 15 * 60 * 1000; // 15 minutes cap
const MIN_REFRESH_SECONDS = 5;

/**
 * Append a cache-busting `worldcam_ts` query parameter to an HTTP(S) media URL
 * without clobbering existing query parameters or signed URL tokens when `nonce === 0`.
 */
export function buildRefreshedMediaUrl(
  rawUrl: string,
  nonce: number,
  alwaysBust = false
): string {
  if (!rawUrl) return rawUrl;
  if (nonce <= 0 && !alwaysBust) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set('worldcam_ts', `${Date.now()}-${nonce}`);
    return parsed.toString();
  } catch {
    const sep = rawUrl.includes('?') ? '&' : '?';
    return `${rawUrl}${sep}worldcam_ts=${Date.now()}-${nonce}`;
  }
}

/**
 * Compute the next refresh delay in milliseconds using exponential backoff on errors.
 * - Normal operation (`consecutiveFailures === 0`): `baseSeconds * 1000`
 * - Error backoff (`consecutiveFailures > 0`): `min(baseMs * 2^failures, 15 min)`
 */
export function computeNextRefreshDelayMs(
  refreshSeconds: number | null | undefined,
  consecutiveFailures: number,
  fallbackSeconds = 60
): number {
  const effectiveSeconds = Math.max(
    MIN_REFRESH_SECONDS,
    typeof refreshSeconds === 'number' && refreshSeconds > 0
      ? refreshSeconds
      : fallbackSeconds
  );
  const baseMs = effectiveSeconds * 1000;
  if (consecutiveFailures <= 0) return baseMs;
  const factor = Math.pow(2, Math.min(consecutiveFailures, 6));
  return Math.min(baseMs * factor, MAX_BACKOFF_MS);
}

/**
 * Format an epoch millisecond timestamp as HH:MM:SS UTC for truthful feed freshness display.
 */
export function formatRefreshTimestampUtc(epochMs: number): string {
  const d = new Date(epochMs);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss} UTC`;
}
