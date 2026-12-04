const addressPattern = /^0x[0-9a-f]{40}$/i;
const zeroAddress = '0x' + '0'.repeat(40);

function isWallet(address) {
  return typeof address === 'string' &&
    addressPattern.test(address) &&
    address.toLowerCase() !== zeroAddress;
}

function isAmount(amount) {
  return typeof amount === 'bigint' && amount > 0n;
}

export function selectOffer(mandate, offers, directory, now) {
  if (!Number.isSafeInteger(now) ||
      !Number.isSafeInteger(mandate?.expiresAt) ||
      !isAmount(mandate?.maxUsdcMicros) ||
      !Array.isArray(mandate?.sellerWallets) ||
      !mandate.sellerWallets.every(isWallet)) {
    return { action: 'hold', reason: 'invalid-mandate', checks: [] };
  }

  if (now >= mandate.expiresAt) {
    return { action: 'hold', reason: 'mandate-expired', checks: [] };
  }

  const sellers = new Set(mandate.sellerWallets.map(address => address.toLowerCase()));
  const checks = [];
  let selected = null;

  for (const offer of offers) {
    const wallet = directory.get(offer.seller);
    let reason;
    if (!isWallet(wallet)) {
      reason = 'name-unresolved';
    } else if (!sellers.has(wallet.toLowerCase())) {
      reason = 'seller-not-allowed';
    } else if (!Number.isSafeInteger(offer.expiresAt) || now >= offer.expiresAt) {
      reason = 'offer-expired';
    } else if (!isAmount(offer.usdcMicros)) {
      reason = 'invalid-amount';
    } else if (offer.usdcMicros > mandate.maxUsdcMicros) {
      reason = 'over-budget';
    } else {
      reason = 'eligible';
      if (selected === null || offer.usdcMicros < selected.usdcMicros) {
        selected = { seller: offer.seller, wallet, usdcMicros: offer.usdcMicros };
      }
    }
    checks.push({ seller: offer.seller, reason });
  }

  if (selected === null) {
    const reason = checks.some(check => check.reason === 'over-budget')
      ? 'owner-review-needed'
      : 'no-eligible-offer';
    return { action: 'hold', reason, checks };
  }

  return {
    action: 'select',
    reason: 'lowest-eligible-offer',
    seller: selected.seller,
    recipient: selected.wallet.toLowerCase(),
    usdcMicros: selected.usdcMicros.toString(),
    checks,
  };
}
