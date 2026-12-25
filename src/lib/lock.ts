import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { Platform as RNPlatform } from 'react-native';
import { IS_WEB } from './launch';

/**
 * The adult-site lock. iPhone's own Screen Time filter does the blocking;
 * RotBlock holds its passcode and gives it back 24 hours after you ask.
 * The passcode is sealed by the server (server/lock.mjs): this phone stores it
 * but can't read it.
 */
export const SITE = 'https://rotblock.vercel.app';
/** Screen Time is Apple-only, so the native Android build doesn't show the lock. */
export const LOCK_SUPPORTED = IS_WEB || RNPlatform.OS === 'ios';

const KEY = 'rotblock:lock';

export type LockState = {
  /** The active lock's sealed passcode. */
  token: string | null;
  /** A new passcode being set up. `entries` are the taps that type it; wiped on finish. */
  pending: { token: string; entries: string[][] } | null;
  /** A running (or finished) 24-hour wait. */
  ticket: { ticket: string; unlockAt: number; expiresAt: number } | null;
};

const EMPTY: LockState = { token: null, pending: null, ticket: null };

/** Shared by every screen that shows the lock. */
let current: LockState = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load() {
  loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => { if (raw) current = { ...EMPTY, ...JSON.parse(raw) }; })
    .catch(() => {});
  return loading;
}

/** Saves first, then shows: a passcode that isn't saved must never reach the screen. */
async function save(patch: Partial<LockState>) {
  await load();
  const next = { ...current, ...patch };
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  current = next;
  listeners.forEach((l) => l());
}

async function call<T>(body: Record<string, string>): Promise<T> {
  const res = await fetch(`${IS_WEB ? '' : SITE}/api/lock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error === 'bad_token' ? 'That backup link isn’t valid.' : 'Couldn’t reach RotBlock. Check your connection and try again.');
  }
  return data as T;
}

type RequestReply = { ticket: string; unlockAt: number; expiresAt: number };
export type RevealReply = { code?: string; waiting?: boolean; expired?: boolean; now: number };

export const startSetup = async () => {
  const r = await call<{ token: string; entries: string[][] }>({ action: 'create' });
  await save({ pending: { token: r.token, entries: r.entries } });
};
export const cancelSetup = () => save({ pending: null });
/** Forgets the taps and makes the new passcode the active one. */
export const finishSetup = async () => {
  await load();
  if (current.pending) await save({ token: current.pending.token, pending: null, ticket: null });
};
export const requestCode = async () => {
  if (!current.token) return;
  const r = await call<RequestReply>({ action: 'request', token: current.token });
  await save({ ticket: { ticket: r.ticket, unlockAt: r.unlockAt, expiresAt: r.expiresAt } });
};
export const cancelRequest = () => save({ ticket: null });
export const reveal = () => call<RevealReply>({ action: 'reveal', ticket: current.ticket?.ticket ?? '' });
export const clearLock = () => save({ token: null, ticket: null });

export const backupLink = (token: string) => `${SITE}/lock#t=${token}`;
export const tokenFrom = (text: string) => text.match(/[#&]t=([\w-]+)/)?.[1] ?? null;

/** Restore from a backup link. Never replaces a lock that's already here. */
export const restore = async (token: string) => {
  await load();
  if (current.token || current.pending) {
    if (current.token === token) return;
    throw new Error('This phone already has a lock, so the backup link was ignored.');
  }
  await call<RequestReply>({ action: 'request', token }); // checks it's genuine
  await save({ token });
};

export function useLock() {
  const [state, setState] = useState<LockState & { ready: boolean }>({ ...current, ready: false });
  const sync = useCallback(() => setState({ ...current, ready: true }), []);
  useEffect(() => {
    listeners.add(sync);
    load().then(sync);
    return () => { listeners.delete(sync); };
  }, [sync]);
  return state;
}
