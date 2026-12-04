import assert from 'node:assert/strict';
import test from 'node:test';
import { selectOffer } from './mandate.mjs';
import { directory, mandate, now, offers, shopWallet } from './scenario.mjs';

test('picks the lowest quote meeting all three mandate conditions', () => {
  const lowerEligibleOffer = { ...offers[0], usdcMicros: 44_000_000n };
  const result = selectOffer(mandate, [...offers, lowerEligibleOffer], directory, now);
  assert.equal(result.action, 'select');
  assert.equal(result.recipient, shopWallet);
  assert.equal(result.usdcMicros, '44000000');
  assert.deepEqual(result.checks.map(check => check.reason), [
    'eligible', 'over-budget', 'seller-not-allowed', 'eligible',
  ]);
});

test('includes the exact amount ceiling and holds an over-budget quote for owner review', () => {
  const atLimit = { ...offers[0], usdcMicros: mandate.maxUsdcMicros };
  assert.equal(selectOffer(mandate, [atLimit], directory, now).action, 'select');
  assert.equal(selectOffer(mandate, [offers[1]], directory, now).reason, 'owner-review-needed');
});

test('holds once the mandate or quote reaches its expiry', () => {
  assert.equal(selectOffer(mandate, offers, directory, mandate.expiresAt).reason, 'mandate-expired');
  const result = selectOffer(mandate, [offers[0]], directory, offers[0].expiresAt);
  assert.equal(result.action, 'hold');
  assert.equal(result.checks[0].reason, 'offer-expired');
});

test('fails closed when the name is unresolved or the amount is invalid', () => {
  const result = selectOffer(mandate, [
    { ...offers[0], seller: 'unresolved.eth', resolvedWallet: shopWallet },
    { ...offers[0], usdcMicros: -1n },
  ], directory, now);
  assert.equal(result.action, 'hold');
  assert.deepEqual(result.checks.map(check => check.reason), [
    'name-unresolved', 'invalid-amount',
  ]);
  assert.equal(selectOffer({ ...mandate, maxUsdcMicros: NaN }, offers, directory, now).reason, 'invalid-mandate');
});
