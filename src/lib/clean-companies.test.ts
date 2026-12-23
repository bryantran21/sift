import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCompanies } from './device';
import { hasAuthCookie } from './supabase-config';

test('cleanCompanies keeps trimmed, unique strings and drops junk', () => {
  assert.deepEqual(cleanCompanies([' Stripe ', 'Ramp', 'Stripe', '', 42, null, 'Zscaler']), ['Stripe', 'Ramp', 'Zscaler']);
  assert.deepEqual(cleanCompanies('Stripe'), []);
  assert.equal(cleanCompanies(Array.from({ length: 500 }, (_, i) => `Co ${i}`)).length, 300);
  assert.equal(cleanCompanies(['x'.repeat(500)])[0]!.length, 100);
});

test('hasAuthCookie spots Supabase session cookies, including chunked ones', () => {
  assert.equal(hasAuthCookie(['sift_device', 'sb-abc-auth-token']), true);
  assert.equal(hasAuthCookie(['sb-abc-auth-token.0', 'sb-abc-auth-token.1']), true);
  assert.equal(hasAuthCookie(['sift_device', 'sb-abc-auth-token-code-verifier', 'sb-abc-auth-token-flows-code-verifier']), false);
});
