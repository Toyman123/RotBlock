import type { AppId } from './platforms';

export type BlockStats = {
  day: string;
  /** Set when `day` is the phone's local day. Versions before 1.4.0 saved the UTC day. */
  localDay: boolean;
  total: number;
  today: number;
  byApp: Record<AppId, number>;
  todayByApp: Record<AppId, number>;
};

/**
 * Saved block counts with anything missing or damaged filled in, or null if there
 * is no record at all. A missing total is the sum of the apps.
 *
 * Copied as text into the Safari blocker (see scripts/build-userscript.mts), so
 * it must not use anything outside itself.
 */
export function readStats(raw: unknown): BlockStats | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const s = raw as Record<string, any>;
  const ok = (n: unknown): n is number => typeof n === 'number' && isFinite(n) && n >= 0;
  const counts = (r: any) => {
    const one = (id: string) => (r && ok(r[id]) ? r[id] : 0);
    return { youtube: one('youtube'), instagram: one('instagram'), linkedin: one('linkedin') };
  };
  const sum = (r: Record<AppId, number>) => r.youtube + r.instagram + r.linkedin;
  const byApp = counts(s.byApp), todayByApp = counts(s.todayByApp);
  return {
    day: String(s.day), localDay: s.localDay === true,
    total: ok(s.total) ? s.total : sum(byApp), today: ok(s.today) ? s.today : sum(todayByApp),
    byApp, todayByApp,
  };
}
