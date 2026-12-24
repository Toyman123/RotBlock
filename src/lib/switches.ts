import type { FilterConfig, Platform } from './platforms';

type Switches = { enabled: boolean; rules: Record<string, boolean> };

/**
 * Reads the on/off switches out of untrusted settings: a #rb= link, which any
 * website can make, or what an older blocker saved. Returns null if they are not
 * RotBlock's own.
 *
 * Only the switches are ever used. Styles, patterns, wording and links are
 * rebuilt from the blocker's own rules, so none can be slipped in from outside.
 *
 * Copied as text into the Safari blocker (see scripts/build-userscript.mts), so
 * it must not use anything outside itself.
 */
export function readSwitches(value: unknown, defaults: Record<string, boolean>, build: Platform['build']): Switches | null {
  const isObject = (x: unknown): x is Record<string, unknown> => Object.prototype.toString.call(x) === '[object Object]';
  if (!isObject(value) || typeof value.enabled !== 'boolean') return null;
  const keys = Object.keys(defaults);

  if ('rules' in value) {
    const given = value.rules;
    if (!isObject(given)) return null;
    const known = keys.filter((k) => Object.prototype.hasOwnProperty.call(given, k));
    if (!known.length || known.some((k) => typeof given[k] !== 'boolean')) return null;
    const rules = { ...defaults };
    for (const k of known) rules[k] = given[k] as boolean;
    return { enabled: value.enabled, rules };
  }

  // Versions before 1.4.0 sent the finished filters without the switches. Accept
  // them only if they are exactly what some set of switches produces.
  const print = (c: Partial<FilterConfig>) =>
    JSON.stringify([c.css, c.redirects, c.overlays, !!(c.textHide?.length || c.labelHide?.length)]);
  const wanted = print(value as Partial<FilterConfig>);
  for (let n = 0; n < 2 ** keys.length; n++) {
    const rules = Object.fromEntries(keys.map((k, i) => [k, !!(n & (1 << i))]));
    if (print(build(rules)) === wanted) return { enabled: value.enabled, rules };
  }
  return null;
}
