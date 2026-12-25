import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST, WAIT_MS, WINDOW_MS, handle, tapsFor } from './lock.mjs';

process.env.LOCK_SECRET = 'test-secret-test-secret-test-secret';
const NOW = 1_800_000_000_000;

/** Type the taps like an iPhone keypad: submits at 4 digits. */
function type(taps) {
  let s = '';
  taps.forEach((t, i) => {
    s = t === 'del' ? s.slice(0, -1) : s + t;
    if (s.length === 4) assert.equal(i, taps.length - 1, 'submitted early');
  });
  return s;
}

test('tap sequences always type the code, and never submit early', () => {
  for (let i = 0; i < 10000; i++) {
    const code = String(i).padStart(4, '0');
    assert.equal(type(tapsFor(code)), code);
  }
});

test('code comes back after 24 hours and not before', () => {
  const [, made] = handle({ action: 'create' }, NOW);
  const code = type(made.entries[0]);
  made.entries.forEach((e) => assert.equal(type(e), code));
  const [, req] = handle({ action: 'request', token: made.token }, NOW);
  assert.equal(req.unlockAt, NOW + WAIT_MS);
  const reveal = (t) => handle({ action: 'reveal', ticket: req.ticket }, t)[1];
  for (const t of [NOW, NOW + WAIT_MS - 1]) {
    assert.equal(reveal(t).waiting, true);
    assert.equal(reveal(t).code, undefined);
  }
  assert.equal(reveal(NOW + WAIT_MS).code, code);
  assert.equal(reveal(NOW + WAIT_MS + WINDOW_MS + 1).expired, true);
  assert.equal(reveal(NOW + WAIT_MS + WINDOW_MS + 1).code, undefined);
});

test('sealed text cannot be swapped, edited or faked', () => {
  const [, made] = handle({ action: 'create' }, NOW);
  assert.equal(handle({ action: 'reveal', ticket: made.token }, NOW)[0], 400);
  const raw = Buffer.from(made.token, 'base64url');
  raw[30] ^= 1;
  assert.equal(handle({ action: 'request', token: raw.toString('base64url') }, NOW)[0], 400);
  for (const token of [undefined, '', 'x', {}]) assert.equal(handle({ action: 'request', token }, NOW)[0], 400);
  assert.equal(handle(null, NOW)[0], 400);
});

test('refuses to make locks without its secret', async () => {
  const saved = process.env.LOCK_SECRET;
  delete process.env.LOCK_SECRET;
  const post = (b) => POST(new Request('http://x/api/lock', { method: 'POST', body: b }));
  assert.equal((await post('{"action":"create"}')).status, 503);
  assert.equal((await post('nope')).status, 400);
  process.env.LOCK_SECRET = saved;
  assert.equal((await post('{"action":"create"}')).status, 200);
});
