# Mandate Market architecture

A shop owner sets the purchasing limit, expiry, and allowed seller wallets. The procurement agent takes structured seller quotes and selects the cheapest one that meets all three rules. The agent asks the owner to review an over-budget quote from an authorized seller. Missing or mismatched seller addresses, invalid quotes, and expired instructions stop the order.

- **ENSv2 on Ethereum Sepolia.** The browser and CLI resolve `.eth` seller identities through the Universal Resolver. The mandate compares the resulting address against an independently supplied allowlist. The browser uses sample prices and does not sign or send transactions.
- **SaucerSwap V1 on Hedera Testnet.** The treasury CLI reads a live HBAR-to-SAUCE quote and simulates the exact router call. In LLM mode, Gemini 3.1 Flash-Lite receives the pricing, gas, and procurement schedule to choose `swap` or `wait`. The CLI enforces the amount and fee caps, recipient, expiry, and receive floor. It signs only after a valid swap decision and an explicit execute flag. It verifies the received SAUCE against the minimum using the receipt’s transfer logs.
- **Tachi EVM on Bitcoin Signet.** `MandateGuard` checks the agent, seller, per-order USDC limit, expiry, and uniqueness of the order ID. It records approved orders without transferring tokens or giving the agent custody. The Signet deployment binds the same seller wallet that the Sepolia demo resolves. The browser and treasury components can be exercised separately from the guard.

The supplier quote selector is deterministic. Gemini is a runtime dependency of the treasury CLI’s LLM mode. The example prices, the Hedera swap, and the Tachi order approvals demonstrate separate parts of the workflow. There is no cross-chain settlement or automatic debiting of a retailer’s wallet.

## Build provenance

Before the event, the team researched sponsor requirements and considered the idea. Work on the project’s source code started during Agentic Markets. The implementation did not import code from another entry. Public dependencies and their roles are documented in the README and pinned in the lockfile.

Codex was asked to implement mandate checks, show live ENS identity resolution and clear allow/hold decisions, execute a Hedera testnet swap only when its live quote clears the configured minimum, and enforce the order rules in a Tachi Solidity contract. The implementation and test files that Codex helped write are listed in the repository README. Team contribution evidence belongs in the submission when verified.

## Build plan and acceptance checks

1. Model a shop mandate with an expiry, an integer per-order cap in USDC micros, and an allowlist. Use fixture quotes to test selection, review, and refusal before connecting to a test network.
2. Register and resolve a test supplier identity on ENSv2 Sepolia. Exercise the same resolver and decision logic in the browser and CLI, with a separately entered authorized seller wallet.
3. Query SaucerSwap V1 on Hedera Testnet, enforce a user-set minimum and simulate the swap before broadcasting. Match the receipt's token transfer to the floor and record the fee. Run a higher-floor case to establish that no swap is sent.
4. Compile and test the Solidity guard for Cancun, then deploy it to Tachi Signet using test VTXOs. Use a 50 USDC cap and verify positive and negative cases against the same seller. Read the event, custom error, and post-transaction state from the public RPC.
5. Give Gemini the same live quote and fee estimate with two procurement deadlines. Verify that waiting preserves the wallet nonce and that a swap decision leads to a confirmed testnet receipt. Treat a failed, late or invalid model response as a wait. [Decision prompt and settings](hedera-decision.mjs)
