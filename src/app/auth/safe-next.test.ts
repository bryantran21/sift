import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from './safe-next';

test('same-site paths pass through', () => {
  assert.equal(safeNext('/tracker'), '/tracker');
  assert.equal(safeNext('/?companies=Stripe,Ramp&view=table'), '/?companies=Stripe,Ramp&view=table');
});

test('anything that could leave the site falls back to /', () => {
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'evil.com', '', null, undefined]) {
    assert.equal(safeNext(bad), '/', String(bad));
  }
});
