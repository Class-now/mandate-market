export const now = Date.parse('2026-12-04T07:00:00Z');
export const shopWallet = '0x0000000000000000000000000000000000000001';
const unknownWallet = '0x0000000000000000000000000000000000000002';

export const mandate = {
  expiresAt: now + 86_400_000,
  maxUsdcMicros: 50_000_000n,
  sellerWallets: [shopWallet],
};

// All names, resolutions, quotes, and timestamps in this scenario are fixtures.
export const directory = new Map([
  ['tea-wholesaler.eth', shopWallet],
  ['unlisted-wholesaler.eth', unknownWallet],
]);

export const offers = [
  {
    seller: 'tea-wholesaler.eth',
    expiresAt: now + 60_000,
    usdcMicros: 48_500_000n,
  },
  {
    seller: 'tea-wholesaler.eth',
    expiresAt: now + 60_000,
    usdcMicros: 52_000_000n,
  },
  {
    seller: 'unlisted-wholesaler.eth',
    expiresAt: now + 60_000,
    usdcMicros: 30_000_000n,
  },
];
