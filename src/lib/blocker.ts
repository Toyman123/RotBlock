import { useEffect, useState } from 'react';
import { IS_WEB } from './launch';
import { dayKey, isToday } from './day';
import { readStats, type BlockStats } from './stats';
import { BLOCKER_VERSION } from './version';

/** The counts are as of the last block, so start "today" over if the day has changed since. */
function upToDate(s: BlockStats | null): BlockStats | null {
  if (!s) return null;
  const now = new Date();
  const today = { ...s, day: dayKey(now), localDay: true };
  return isToday(s.day, s.localDay, now) ? today : { ...today, today: 0, todayByApp: { youtube: 0, instagram: 0, linkedin: 0 } };
}

export type BlockerInfo = { active: boolean; outdated: boolean; version: string | null; stats: BlockStats | null };

/**
 * Reads what the Stillwane Safari blocker leaves on this page (see
 * scripts/build-userscript.mts): whether it's installed, and its block counts.
 */
function read(): BlockerInfo {
  if (!IS_WEB || typeof document === 'undefined') return { active: false, outdated: false, version: null, stats: null };
  const root = document.documentElement;
  const version = root.getAttribute('data-rotblock-blocker');
  let stats: BlockStats | null = null;
  try {
    const raw = root.getAttribute('data-rotblock-stats');
    if (raw) stats = upToDate(readStats(JSON.parse(raw)));
  } catch {}
  return { active: !!version, outdated: !!version && version !== BLOCKER_VERSION, version, stats };
}

export function useBlocker(): BlockerInfo {
  const [info, setInfo] = useState<BlockerInfo>(read);
  useEffect(() => {
    if (!IS_WEB) return;
    const update = () => setInfo((prev) => {
      const next = read();
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
    const t = setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', update); };
  }, []);
  return info;
}
