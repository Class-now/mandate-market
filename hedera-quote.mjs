import { createPublicClient, formatUnits, http, parseAbi, parseUnits } from 'viem';
import { hederaTestnet } from 'viem/chains';

const router = '0x0000000000000000000000000000000000004b40'; // 0.0.19264
const path = [
  '0x0000000000000000000000000000000000003ad2', // WHBAR 0.0.15058
  '0x0000000000000000000000000000000000120f46', // SAUCE 0.0.1183558
];
const abi = parseAbi([
  'function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)',
]);

function positiveUnits(value, decimals, symbol) {
  const decimalPattern = new RegExp(`^\\d+(?:\\.\\d{1,${decimals}})?$`);
  if (!decimalPattern.test(value)) throw new Error(`Enter ${symbol} with up to ${decimals} decimal places.`);
  const units = parseUnits(value, decimals);
  if (units <= 0n) throw new Error(`${symbol} must be positive.`);
  return units;
}

async function main() {
  const [, , whbar, minimumSauce] = process.argv;
  const amountIn = positiveUnits(whbar, 8, 'WHBAR');
  const minimumOut = positiveUnits(minimumSauce, 6, 'SAUCE');
  const client = createPublicClient({
    chain: hederaTestnet,
    transport: http('https://testnet.hashio.io/api', { timeout: 10_000, retryCount: 1 }),
  });

  const chainId = await client.getChainId();
  if (chainId !== hederaTestnet.id) throw new Error(`Unexpected Hedera chain ID: ${chainId}`);

  const amounts = await client.readContract({
    address: router,
    abi,
    functionName: 'getAmountsOut',
    args: [amountIn, path],
  });
  if (amounts.length !== path.length || amounts[0] !== amountIn || amounts[1] <= 0n) {
    throw new Error('Invalid SaucerSwap quote.');
  }

  console.log(JSON.stringify({
    mode: 'testnet quote',
    chainId,
    router,
    checkedAt: new Date().toISOString(),
    inputWhbar: formatUnits(amountIn, 8),
    quotedSauce: formatUnits(amounts[1], 6),
    minimumSauce: formatUnits(minimumOut, 6),
    action: amounts[1] >= minimumOut ? 'quote-meets-minimum' : 'wait',
  }, null, 2));
}

main().catch(error => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
