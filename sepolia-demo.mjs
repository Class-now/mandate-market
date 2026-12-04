import { checkSeller, sepoliaClient } from './ens-market.mjs';

async function main() {
  const [, , input, allowedWallet] = process.argv;
  if (!input || !allowedWallet) {
    throw new Error('Usage: node sepolia-demo.mjs <seller.eth> <wallet-authorized-by-the-shop>');
  }

  const client = sepoliaClient(process.env.SEPOLIA_RPC_URL);
  console.log(JSON.stringify(await checkSeller(client, input, allowedWallet), null, 2));
}

main().catch(error => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
