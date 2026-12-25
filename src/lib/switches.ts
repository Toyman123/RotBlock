type Switches = { enabled: boolean; rules: Record<string, boolean> };
type Legacy = { keys: string[]; prints: string };

/**
 * Fingerprints of every set of filters version 1.3.0 could produce. It sent and
 * saved finished filters without the switches they came from. Entry n is the one
 * where switch i was on if bit i of n is set. Frozen: never needs updating.
 */
export const LEGACY: Record<string, Legacy> = {
  youtube: {
    keys: ['hideShorts', 'hideHome', 'hideRecommended', 'hideComments'],
    prints: 'ue0q96 xbv4yj txr6s9 3riqso 1fc8gb jx1o4a 1fchbiw 1lq4tl5 4353ld 18j7k2o 133j45e ttfwr7 1voxng0 1dhumdd v187ab 1816z6a',
  },
  instagram: {
    keys: ['messagesOnly', 'hideReels', 'blockSharedReels', 'hideExplore', 'hideFeed'],
    prints: '19xuaw9 1cvzvzb 1aw0kzy 1cvzvzb pt5ok7 1urj0ut pgk1cs 1urj0ut 18jqpq3 rbgk7t 1q0bauo rbgk7t 6gzua1 ky8x2j 159fvfm ky8x2j 1s60f02 fqelg0 1m8zk6x fqelg0 10ahnls 1s8r3qa 1idcw2z 1s8r3qa am6oto 1kc46su ah9ix3 1kc46su 9w507y 1nka258 1od4hud 1nka258',
  },
  linkedin: {
    keys: ['hideFeed', 'hidePromoted', 'hideBadges', 'messagesOnly'],
    prints: '19xuaw9 w56nik 1kfld5s bgii4l 1gyaup1 s1jeo0 1u6ylv0 9hh51l iu6amb i5xcfa 19wsqtm s88gbz 1h80ihb 131qpbe 2lne2u r9gy77',
  },
};

/**
 * Reads the on/off switches out of untrusted settings: a #rb= link, which any
 * website can make, or what an older blocker saved. Returns null if they are not
 * Stillwane's own.
 *
 * Only the switches are ever used. Styles, patterns, wording and links are
 * rebuilt from the blocker's own rules, so none can be slipped in from outside.
 *
 * Copied as text into the Safari blocker (see scripts/build-userscript.mts), so
 * it must not use anything outside itself.
 */
export function readSwitches(value: unknown, defaults: Record<string, boolean>, legacy: Legacy): Switches | null {
  const isObject = (x: unknown): x is Record<string, unknown> => Object.prototype.toString.call(x) === '[object Object]';
  if (!isObject(value) || typeof value.enabled !== 'boolean') return null;
  const rules = { ...defaults };

  if ('rules' in value) {
    const given = value.rules;
    if (!isObject(given)) return null;
    const known = Object.keys(defaults).filter((k) => Object.prototype.hasOwnProperty.call(given, k));
    if (!known.length || known.some((k) => typeof given[k] !== 'boolean')) return null;
    for (const k of known) rules[k] = given[k] as boolean;
    return { enabled: value.enabled, rules };
  }

  const text = JSON.stringify([value.css, value.redirects, value.overlays, value.textHide]);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  const n = legacy.prints.split(' ').indexOf(hash.toString(36));
  if (n < 0) return null;
  legacy.keys.forEach((k, i) => { if (k in rules) rules[k] = !!(n & (1 << i)); });
  return { enabled: value.enabled, rules };
}
