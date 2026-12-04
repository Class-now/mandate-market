import assert from 'node:assert/strict';
import {
  decodeEventLog, decodeFunctionResult, encodeFunctionData, getAddress,
  keccak256, parseAbi, toFunctionSelector, toHex,
} from 'viem';
import { budget, checkSeller, sepoliaClient } from './ens-market.mjs';

const rpc = 'https://rpc-signet.tachibtc.com';
const guard = '0x0bfbe5205a9a419b90bD001f92228aDa2cdE077F';
const seller = '0x41B6A7B9f21E60DD4dB0fbdB54F31166459344F1';
const transactions = {
  deploy: '790cd5bc914481aa11dab62b63458f27cab834c8a719836e4dfb7f5158c475ef',
  approved: '1f378a75af8b3be157031cbd813fc53a78a7ad5844516b4c782c37977e605ced',
  rejected: 'c65263b6ae6a63b4127ee845acd126f5319a0909185a1b46ac9b7cb54908c621',
};
const abi = parseAbi([
  'function seller() view returns (address)',
  'function maxUsdcMicros() view returns (uint256)',
  'function approved(bytes32) view returns (bool)',
  'event OrderApproved(bytes32 indexed orderId, address indexed seller, uint256 usdcMicros)',
]);

async function read(path, body) {
  const response = await fetch(`${rpc}/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  return response.json();
}

async function state(functionName, args = []) {
  const { status, return_data: data } = await read('tachi_evmCall', {
    to: guard, data: encodeFunctionData({ abi, functionName, args }),
  });
  assert.equal(status, 1, `Could not read ${functionName} on Tachi Signet`);
  return decodeFunctionResult({ abi, functionName, data });
}

const approvedOrder = keccak256(toHex('mandate-market-tachi-verified-48.50'));
const rejectedOrder = keccak256(toHex('mandate-market-tachi-verified-52.00'));
const [ens, deployed, approved, rejected, onchainSeller, onchainCap, approvedStored, rejectedStored] = await Promise.all([
  checkSeller(sepoliaClient(process.env.SEPOLIA_RPC_URL), 'mandate-market.eth', seller),
  read(`tachi_evmReceipt?hash=${transactions.deploy}`),
  read(`tachi_evmReceipt?hash=${transactions.approved}`),
  read(`tachi_evmReceipt?hash=${transactions.rejected}`),
  state('seller'), state('maxUsdcMicros'), state('approved', [approvedOrder]), state('approved', [rejectedOrder]),
]);

assert.equal(getAddress(ens.resolvedWallet), seller);
assert.equal(ens.decision.action, 'select');
assert.equal(getAddress(onchainSeller), seller);
assert.equal(onchainCap, budget);
assert.equal(deployed.tx_hash, transactions.deploy);
assert.equal(deployed.status, 1);
assert.equal(getAddress(deployed.contract_address), guard);
assert.equal(approved.tx_hash, transactions.approved);
assert.equal(approved.status, 1);
assert.equal(getAddress(approved.to), guard);
assert.equal(approved.logs.length, 1);
assert.equal(getAddress(approved.logs[0].address), guard);
const approval = decodeEventLog({ abi, ...approved.logs[0] });
assert.equal(approval.eventName, 'OrderApproved');
assert.deepEqual(approval.args, { orderId: approvedOrder, seller, usdcMicros: BigInt(ens.decision.usdcMicros) });
assert.equal(approvedStored, true);
assert.equal(rejected.tx_hash, transactions.rejected);
assert.equal(rejected.status, 0);
assert.equal(getAddress(rejected.to), guard);
assert.equal(rejected.return_data, toFunctionSelector('AmountOutsideMandate()'));
assert.equal(rejected.logs.length, 0);
assert.equal(rejectedStored, false);

console.log(`Seller ${ens.seller} resolved on Sepolia to ${seller}`);
console.log(`MandateGuard deployed to Tachi Signet at ${guard}`);
console.log(`48.50 USDC | OrderApproved | approved(orderId) = ${approvedStored} | ${approved.fee_sats} test sats`);
console.log(`52.00 USDC | AmountOutsideMandate | approved(orderId) = ${rejectedStored} | ${rejected.fee_sats} test sats`);
for (const [name, hash] of Object.entries(transactions)) {
  console.log(`${name} receipt: ${rpc}/tachi_evmReceipt?hash=${hash}`);
}
