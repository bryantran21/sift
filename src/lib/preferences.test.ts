import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_PREFERENCES, cleanPreferences, hasPreferences } from './preferences';

test('cleanPreferences keeps known keys only, in display order', () => {
  assert.deepEqual(
    cleanPreferences({
      companies: [' Stripe ', 'Stripe', 7, ''],
      industries: ['quant', 'tech', 'nope'],
      roles: ['data', 'other', 'swe-general'],
      levels: ['unknown', 'senior', 'intern'],
    }),
    { companies: ['Stripe'], industries: ['tech', 'quant'], roles: ['swe-general', 'data'], levels: ['intern', 'senior'] },
  );
});

test('cleanPreferences survives junk', () => {
  for (const bad of [null, undefined, 'x', 3, [], { roles: 'data', companies: {} }]) {
    assert.deepEqual(cleanPreferences(bad), NO_PREFERENCES);
  }
});

test('hasPreferences', () => {
  assert.equal(hasPreferences(NO_PREFERENCES), false);
  assert.equal(hasPreferences({ ...NO_PREFERENCES, levels: ['intern'] }), true);
});
