import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { googleAuthUrl, googleCreds, newPendingSignIn, parsePending } from './google-oauth';

test('googleCreds needs both values', () => {
  assert.equal(googleCreds({}), null);
  assert.equal(googleCreds({ GOOGLE_CLIENT_ID: 'id' }), null);
  assert.equal(googleCreds({ GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: ' ' }), null);
  assert.deepEqual(googleCreds({ GOOGLE_CLIENT_ID: 'id\n', GOOGLE_CLIENT_SECRET: 's' }), { clientId: 'id', clientSecret: 's' });
});

test('googleAuthUrl returns to our host and never leaks the raw nonce or verifier', () => {
  const p = newPendingSignIn('/tracker');
  const url = googleAuthUrl('cid', 'https://sift.bhtran.com', p);
  const q = new URL(url).searchParams;
  assert.equal(q.get('redirect_uri'), 'https://sift.bhtran.com/auth/google/callback');
  assert.equal(q.get('state'), p.state);
  assert.equal(q.get('nonce'), createHash('sha256').update(p.nonce).digest('hex'));
  assert.equal(q.get('code_challenge'), createHash('sha256').update(p.verifier).digest('base64url'));
  assert.ok(!url.includes(p.nonce) && !url.includes(p.verifier));
});

test('parsePending round-trips and rejects junk', () => {
  const p = newPendingSignIn('/');
  assert.deepEqual(parsePending(JSON.stringify(p)), p);
  for (const bad of [undefined, '', 'nope', 'null', '{}', JSON.stringify({ ...p, state: '' })]) {
    assert.equal(parsePending(bad), null);
  }
});
