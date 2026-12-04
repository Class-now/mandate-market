import { formatUnits, parseUnits } from 'viem';
import { budget, checkSeller, sepoliaClient } from '../ens-market.mjs';
import { example } from './example.mjs';

const client = sepoliaClient();
const form = document.querySelector('#quote-form');
const exampleButtons = form.querySelectorAll('[data-example]');
const controls = Array.from(form.elements).filter(element => element.matches('button, input'));
const outcome = document.querySelector('#outcome');
const detail = document.querySelector('#detail');
const resolved = document.querySelector('#resolved');
const amount = document.querySelector('#amount');
const chain = document.querySelector('#chain');
const limit = formatUnits(budget, 6);
const readyDetail = 'The agent compares the resolved address and quote against the mandate.';

const decisions = {
  eligible: ['allowed', 'Order allowed', 'The ENS wallet matches the mandate and the quote is within the spending limit.'],
  'seller-not-allowed': ['blocked', 'Seller blocked', 'The resolved address differs from the wallet authorized by the shop.'],
  'over-budget': ['blocked', 'Owner review needed', 'The seller is authorized. The quote exceeds the mandate and requires the shop owner’s approval.'],
  'name-unresolved': ['blocked', 'Seller unresolved', 'Sepolia did not return an address for this name. The agent will hold the order.'],
};

function show(state, title, description, wallet = '—', quote = '—', network = 'Ethereum Sepolia') {
  outcome.dataset.state = state;
  outcome.textContent = title;
  detail.textContent = description;
  resolved.textContent = wallet;
  amount.textContent = `${quote} / ${limit} USDC`;
  chain.textContent = network;
}

function setExample(selected) {
  for (const button of exampleButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.example === selected));
  }
  form.elements.seller.value = example.name;
  form.elements.wallet.value = selected === 'seller' ? example.otherWallet : example.wallet;
  form.elements.quote.value = selected === 'budget' ? '52.00' : '48.50';
  show('ready', 'Ready to check', readyDetail);
}

for (const button of exampleButtons) {
  button.addEventListener('click', () => setExample(button.dataset.example));
}

form.addEventListener('input', () => {
  for (const button of exampleButtons) button.setAttribute('aria-pressed', 'false');
  show('ready', 'Ready to check', readyDetail);
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const { seller, wallet, quote } = form.elements;
  const price = quote.value.trim();
  const quoteMicros = /^\d+(?:\.\d{1,6})?$/.test(price) ? parseUnits(price, 6) : 0n;
  if (quoteMicros <= 0n) {
    show('blocked', 'Check the quote amount', 'Enter a positive USDC amount with up to six decimal places.');
    quote.focus();
    return;
  }

  for (const control of controls) control.disabled = true;
  show('ready', 'Resolving seller…', 'Reading the ENS record from Ethereum Sepolia.', '—', price);
  try {
    const report = await checkSeller(client, seller.value, wallet.value.trim(), quoteMicros);
    const [state, title, description] = decisions[report.decision.checks[0]?.reason]
      ?? ['blocked', 'Order held', report.decision.reason];
    show(state, title, description, report.resolvedWallet ?? 'No address', price, `Ethereum Sepolia · ${report.chainId}`);
  } catch (error) {
    show('blocked', 'Check unavailable', error.shortMessage ?? error.message, '—', price);
  } finally {
    for (const control of controls) control.disabled = false;
  }
});

document.querySelector('#fixture-note').textContent = example.note;
setExample('allowed');
