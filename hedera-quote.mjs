import { formatUnits } from 'viem';
import { hederaTestnet } from 'viem/chains';
import { hederaTestnetClient, positiveUnits, quoteSauce, router } from './hedera-market.mjs';

async function main() {
  const [, , whbar, minimumSauce] = process.argv;
  const amountIn = positiveUnits(whbar, 8, 'WHBAR');
  const minimumOut = positiveUnits(minimumSauce, 6, 'SAUCE');
  const client = await hederaTestnetClient();
  const quoted = await quoteSauce(client, amountIn);

  console.log(JSON.stringify({
    mode: 'testnet quote',
    chainId: hederaTestnet.id,
    router,
    checkedAt: new Date().toISOString(),
    inputWhbar: formatUnits(amountIn, 8),
    quotedSauce: formatUnits(quoted, 6),
    minimumSauce: formatUnits(minimumOut, 6),
    action: quoted >= minimumOut ? 'quote-meets-minimum' : 'wait',
  }, null, 2));
}

main().catch(error => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
