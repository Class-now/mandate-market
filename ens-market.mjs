import { createPublicClient, http, isAddress, zeroAddress } from 'viem';
import { sepolia } from 'viem/chains';
import { normalize } from 'viem/ens';
import { selectOffer } from './mandate.mjs';

const publicRpc = 'https://ethereum-sepolia-rpc.publicnode.com';
export const budget = 50_000_000n;

export function sepoliaClient(rpcUrl = publicRpc) {
  return createPublicClient({
    chain: sepolia,
    transport: http(rpcUrl, { timeout: 10_000, retryCount: 1 }),
  });
}

export async function checkSeller(client, input, allowedWallet, usdcMicros = 48_500_000n) {
  if (!input || !isAddress(allowedWallet ?? '') || allowedWallet.toLowerCase() === zeroAddress) {
    throw new Error('Enter the nonzero Ethereum address authorized by the shop.');
  }
  const seller = normalize(input.trim());
  if (!seller.endsWith('.eth')) throw new Error('Enter a .eth seller name.');

  const chainId = await client.getChainId();
  if (chainId !== sepolia.id) throw new Error(`Unexpected Ethereum chain ID: ${chainId}`);
  const resolvedWallet = await client.getEnsAddress({ name: seller });

  const now = Date.now();
  const mandate = {
    expiresAt: now + 86_400_000,
    maxUsdcMicros: budget,
    sellerWallets: [allowedWallet],
  };
  const offer = { seller, expiresAt: now + 60_000, usdcMicros };
  return {
    mode: 'live Sepolia name resolution with a simulated offer',
    chainId,
    seller,
    resolvedWallet,
    decision: selectOffer(mandate, [offer], new Map([[seller, resolvedWallet]]), now),
  };
}
