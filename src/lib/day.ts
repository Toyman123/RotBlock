/**
 * Calendar days for the "today" counters, always in the phone's own time zone.
 *
 * Both functions are also copied as text into the Safari blocker (see
 * scripts/build-userscript.mts), so they must not use anything outside themselves
 * except each other.
 */

/** Local calendar day, "YYYY-MM-DD". */
export function dayKey(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/**
 * Do counts saved under `day` still belong to today?
 *
 * A day one ahead counts as today: it comes from flying west, or from versions
 * that saved the UTC day (which turns over in the evening in the Americas).
 * Callers relabel it as today, so it resets at the next midnight. Counts without
 * the localDay mark are from those versions, so their UTC day is honoured too.
 */
export function isToday(day: string, localDay: boolean | undefined, now: Date): boolean {
  if (day === dayKey(now)) return true;
  // Noon, because some time zones skip midnight when the clocks change.
  if (day === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12))) return true;
  return !localDay && day === now.toISOString().slice(0, 10);
}
