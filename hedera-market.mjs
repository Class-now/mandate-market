import { createPublicClient, http, parseAbi, parseUnits } from 'viem';
import { hederaTestnet } from 'viem/chains';

export const router = '0x0000000000000000000000000000000000004b40'; // 0.0.19264
export const path = [
  '0x0000000000000000000000000000000000003ad2', // WHBAR 0.0.15058
  '0x0000000000000000000000000000000000120f46', // SAUCE 0.0.1183558
];
export const routerAbi = parseAbi([
  'function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)',
  'function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[])',
]);

export function hederaTransport() {
  return http('https://testnet.hashio.io/api', { timeout: 10_000, retryCount: 1 });
}

export function positiveUnits(value, decimals, symbol) {
  const decimalPattern = new RegExp(`^\\d+(?:\\.\\d{1,${decimals}})?$`);
  if (!decimalPattern.test(value)) throw new Error(`Enter ${symbol} with up to ${decimals} decimal places.`);
  const units = parseUnits(value, decimals);
  if (units <= 0n) throw new Error(`${symbol} must be positive.`);
  return units;
}

export async function hederaTestnetClient() {
  const client = createPublicClient({ chain: hederaTestnet, transport: hederaTransport() });
  const chainId = await client.getChainId();
  if (chainId !== hederaTestnet.id) throw new Error(`Unexpected Hedera chain ID: ${chainId}`);
  return client;
}

export async function quoteSauce(client, amountIn) {
  const amounts = await client.readContract({
    address: router,
    abi: routerAbi,
    functionName: 'getAmountsOut',
    args: [amountIn, path],
  });
  if (amounts.length !== path.length || amounts[0] !== amountIn || amounts[1] <= 0n) {
    throw new Error('Invalid SaucerSwap quote.');
  }
  return amounts[1];
}
