import { createPublicClient, http, isAddress, zeroAddress } from 'viem';
import { sepolia } from 'viem/chains';
import { normalize } from 'viem/ens';
import { selectOffer } from './mandate.mjs';

async function main() {
  const [, , input, allowedWallet] = process.argv;
  if (!input || !isAddress(allowedWallet ?? '') || allowedWallet === zeroAddress) {
    throw new Error('Usage: node sepolia-demo.mjs <seller.eth> <wallet-authorized-by-the-shop>');
  }

  const seller = normalize(input);
  if (!seller.endsWith('.eth')) throw new Error('Enter a .eth seller name.');

  const client = createPublicClient({
    chain: sepolia,
    transport: http(process.env.SEPOLIA_RPC_URL, { timeout: 10_000, retryCount: 1 }),
  });
  const chainId = await client.getChainId();
  if (chainId !== sepolia.id) throw new Error(`Unexpected Ethereum chain ID: ${chainId}`);
  const resolvedWallet = await client.getEnsAddress({ name: seller });

  const now = Date.now();
  const mandate = {
    expiresAt: now + 86_400_000,
    maxUsdcMicros: 50_000_000n,
    sellerWallets: [allowedWallet],
  };
  const offer = { seller, expiresAt: now + 60_000, usdcMicros: 48_500_000n };
  console.log(JSON.stringify({
    mode: 'live Sepolia name resolution with a simulated offer',
    chainId,
    seller,
    resolvedWallet,
    decision: selectOffer(mandate, [offer], new Map([[seller, resolvedWallet]]), now),
  }, null, 2));
}

main().catch(error => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
