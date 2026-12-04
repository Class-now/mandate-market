import { createWalletClient, formatEther, formatUnits, isAddress, parseEther, parseEventLogs, parseAbi, zeroAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hederaTestnet } from 'viem/chains';
import { hederaTestnetClient, hederaTransport, path, positiveUnits, quoteSauce, router, routerAbi } from './hedera-market.mjs';
import { decideSwap } from './hedera-decision.mjs';

const sauce = path[1];
const transferAbi = parseAbi(['event Transfer(address indexed from, address indexed to, uint256 value)']);
const llmMaximumInput = 100_000n; // 0.001 HBAR in tinybars
const llmMaximumFee = parseEther('2');

async function signerFor(address) {
  if (process.stdin.isTTY) throw new Error('Pipe the testnet signing key from the credential store.');
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const secret = input.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(secret)) throw new Error('The testnet credential is missing or invalid.');
  const account = privateKeyToAccount(secret);
  if (account.address.toLowerCase() !== address.toLowerCase()) {
    throw new Error('The credential belongs to a different address.');
  }
  return account;
}

async function main() {
  const [, , hbar, minimumSauce, address, ...options] = process.argv;
  const execute = options.at(-1) === '--execute';
  if (execute) options.pop();
  const llm = options.length === 2 && options[0] === '--llm';
  const procurementDeadline = llm ? Date.parse(options[1]) : null;
  if (!isAddress(address ?? '') || address.toLowerCase() === zeroAddress ||
      (options.length && (!llm || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(options[1]) ||
        !Number.isFinite(procurementDeadline)))) {
    throw new Error('Usage: node hedera-swap.mjs <HBAR> <minimum SAUCE> <testnet wallet> [--llm <UTC deadline, YYYY-MM-DDTHH:MM:SSZ>] [--execute]');
  }
  const amountIn = positiveUnits(hbar, 8, 'HBAR');
  const minimumOut = positiveUnits(minimumSauce, 6, 'SAUCE');
  if (llm && amountIn > llmMaximumInput) throw new Error('The LLM mandate caps input at 0.001 HBAR.');
  if (llm && Date.now() >= procurementDeadline) throw new Error('The procurement deadline has passed.');
  const client = await hederaTestnetClient();
  const quoted = await quoteSauce(client, amountIn);
  const report = {
    chainId: hederaTestnet.id,
    inputHbar: formatUnits(amountIn, 8),
    quotedSauce: formatUnits(quoted, 6),
    minimumSauce: formatUnits(minimumOut, 6),
  };
  if (quoted < minimumOut) {
    console.log(JSON.stringify({ ...report, action: 'wait', reason: 'quote-below-minimum' }, null, 2));
    return;
  }

  const deadline = BigInt(Math.floor(Math.min(Date.now() + 180_000, procurementDeadline ?? Infinity) / 1000));
  const parameters = {
    account: address,
    address: router,
    abi: routerAbi,
    functionName: 'swapExactETHForTokens',
    args: [minimumOut, path, address, deadline],
    value: amountIn * 10n ** 10n,
  };
  const { result, request } = await client.simulateContract(parameters);
  if (result.length !== path.length || result[0] !== amountIn || result[1] < minimumOut) {
    throw new Error('The swap simulation did not meet the mandate.');
  }
  const [gas, gasPrice] = await Promise.all([client.estimateContractGas(parameters), client.getGasPrice()]);
  const gasLimit = (gas * 120n + 99n) / 100n;
  const maximumFee = gasLimit * gasPrice;
  const simulated = {
    ...report,
    expectedSauce: formatUnits(result[1], 6),
    estimatedGasHbar: formatEther(gas * gasPrice),
    maximumGasHbar: formatEther(maximumFee),
  };
  if (llm) {
    if (maximumFee > llmMaximumFee) {
      console.log(JSON.stringify({ ...simulated, action: 'wait', reason: 'gas-above-mandate' }, null, 2));
      return;
    }
    const observedAt = Date.now();
    const nextTreasuryRunInSeconds = 300;
    const input = {
      ...simulated,
      observedAt: new Date(observedAt).toISOString(),
      procurementDeadline: new Date(procurementDeadline).toISOString(),
      secondsToProcure: Math.floor((procurementDeadline - observedAt) / 1000),
      nextTreasuryRunInSeconds,
      waitingMissesOrder: observedAt + nextTreasuryRunInSeconds * 1000 >= procurementDeadline,
      preferredFeeHbar: '0.01',
      missedOrderCostHbar: '1',
      maximumTotalSwapHbar: formatEther(parameters.value + maximumFee),
    };
    const decision = await decideSwap(input);
    console.log(JSON.stringify({ action: 'model-decision', input, decision }, null, 2));
    if (decision.action !== 'swap') {
      console.log(JSON.stringify({ action: 'wait', reason: 'model-did-not-authorize-swap' }, null, 2));
      return;
    }
  }
  if (!execute) {
    console.log(JSON.stringify({ ...simulated, action: 'simulation-passed' }, null, 2));
    return;
  }

  const account = await signerFor(address);
  if (llm && Date.now() >= Number(deadline) * 1000) throw new Error('The simulated swap deadline has passed.');
  const wallet = createWalletClient({ account, chain: hederaTestnet, transport: hederaTransport() });
  const hash = await wallet.writeContract({ ...request, account, gas: gasLimit, gasPrice, type: 'legacy' });
  console.log(JSON.stringify({ ...simulated, action: 'broadcast', hash }, null, 2));
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 45_000 });
  if (receipt.status !== 'success') throw new Error(`Swap was recorded with status ${receipt.status}: ${hash}`);
  const transfers = parseEventLogs({
    abi: transferAbi,
    logs: receipt.logs.filter(log => log.address.toLowerCase() === sauce),
  });
  const received = transfers
    .filter(log => log.args.to.toLowerCase() === address.toLowerCase())
    .reduce((total, log) => total + log.args.value, 0n);
  if (received < minimumOut) throw new Error(`Receipt does not prove the minimum received: ${hash}`);
  console.log(JSON.stringify({
    action: 'confirmed',
    hash,
    receivedSauce: formatUnits(received, 6),
    feeHbar: formatEther(receipt.gasUsed * receipt.effectiveGasPrice),
  }, null, 2));
}

main().catch(error => {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
});
