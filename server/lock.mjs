/**
 * /api/lock: the 24-hour lock behind "Block adult sites".
 *
 * RotBlock makes up the iPhone Screen Time passcode and keeps it from you.
 * Nothing is stored here: the code travels inside sealed (AES-256-GCM) text that
 * only this server can open, so the phone holds it but can't read it. The wait
 * is measured on the server's clock, so changing the phone's date does nothing.
 *
 *   create           -> { token, entries }           token = sealed code
 *   request {token}  -> { ticket, unlockAt, ... }    starts the 24 hours
 *   reveal  {ticket} -> { code } once the wait is over, else { waiting: true }
 *
 * LOCK_SECRET must never change: every existing lock is sealed with it, and
 * losing it means people can't get their Screen Time passcode back.
 */
import { Buffer } from 'node:buffer';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from 'node:crypto';

export const WAIT_MS = 24 * 3600 * 1000;
/** How long the code can be read once the wait ends. After that, wait again. */
export const WINDOW_MS = 12 * 3600 * 1000;

function key() {
  const secret = process.env.LOCK_SECRET;
  if (!secret || secret.length < 32) throw new Error('LOCK_SECRET is missing');
  return createHash('sha256').update(secret).digest();
}

/** `kind` is authenticated too, so a token can't be passed off as a ticket. */
function seal(kind, data) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  c.setAAD(Buffer.from(kind));
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

function open(kind, text) {
  const k = key();
  try {
    const raw = Buffer.from(String(text), 'base64url');
    const d = createDecipheriv('aes-256-gcm', k, raw.subarray(0, 12), { authTagLength: 16 });
    d.setAAD(Buffer.from(kind));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Keys to tap that type `code`, with wrong digits and deletes mixed in so it's
 * hard to remember. Never has 4 digits typed before the end, because iPhone
 * submits on the 4th.
 */
export function tapsFor(code) {
  const taps = [];
  // Decoys go before digits 2 and 3, plus one before 1 or 4.
  const extra = randomInt(2) ? 0 : 3;
  [...code].forEach((digit, i) => {
    if (i === 1 || i === 2 || i === extra) {
      let wrong;
      do wrong = String(randomInt(10)); while (wrong === digit);
      // A decoy in 4th place would submit, so there re-type the 3rd digit instead.
      if (i === 3) taps.push('del', code[2]);
      else taps.push(wrong, 'del');
    }
    taps.push(digit);
  });
  return taps;
}

export function handle(body, now = Date.now()) {
  if (body?.action === 'create') {
    const code = String(randomInt(10000)).padStart(4, '0');
    // Set, confirm, then check: a different sequence each time.
    return [200, { token: seal('lock', { code }), entries: [tapsFor(code), tapsFor(code), tapsFor(code)] }];
  }
  if (body?.action === 'request') {
    const lock = open('lock', body.token);
    if (!lock) return [400, { error: 'bad_token' }];
    const unlockAt = now + WAIT_MS;
    return [200, { ticket: seal('ticket', { code: lock.code, unlockAt }), unlockAt, expiresAt: unlockAt + WINDOW_MS, now }];
  }
  if (body?.action === 'reveal') {
    const t = open('ticket', body.ticket);
    if (!t) return [400, { error: 'bad_ticket' }];
    if (now < t.unlockAt) return [200, { waiting: true, unlockAt: t.unlockAt, now }];
    if (now > t.unlockAt + WINDOW_MS) return [200, { expired: true, now }];
    return [200, { code: t.code, expiresAt: t.unlockAt + WINDOW_MS, now }];
  }
  return [400, { error: 'bad_action' }];
}

export async function POST(request) {
  const headers = { 'Cache-Control': 'no-store' };
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'bad_json' }, { status: 400, headers }); }
  try {
    const [status, data] = handle(body);
    return Response.json(data, { status, headers });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'server' }, { status: 503, headers });
  }
}
