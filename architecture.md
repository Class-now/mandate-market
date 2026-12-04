# Mandate Market architecture

A shop owner sets the purchasing limit, expiry, and allowed seller wallets. The procurement agent takes structured seller quotes and selects the cheapest one that meets all three rules. The agent asks the owner to review an over-budget quote from an authorized seller. Missing or mismatched seller addresses, invalid quotes, and expired instructions stop the order.

- **ENSv2 on Ethereum Sepolia.** The browser and CLI resolve `.eth` seller identities through the Universal Resolver. The mandate compares the resulting address against an independently supplied allowlist. The browser uses sample prices and does not sign or send transactions.
- **SaucerSwap V1 on Hedera Testnet.** The treasury CLI reads a live HBAR-to-SAUCE quote. It waits when the quote misses the minimum and simulates the exact router call before submitting from a funded test wallet. It verifies the received SAUCE against the minimum using the receipt’s transfer logs.
- **Tachi EVM on Bitcoin Signet.** `MandateGuard` checks the agent, seller, per-order USDC limit, expiry, and uniqueness of the order ID. It records approved orders without transferring tokens or giving the agent custody. The browser and treasury components can be exercised separately from the guard.

The quote selector is deterministic. Generative AI assisted development and is not a runtime dependency. The example prices, the Hedera swap, and the Tachi order approvals demonstrate separate parts of the workflow. There is no cross-chain settlement or automatic debiting of a retailer’s wallet.

## Build provenance

Before the event, the team researched sponsor requirements and considered the idea. Work on the project’s source code started during Agentic Markets. The implementation did not import code from another entry. Public dependencies and their roles are documented in the README and pinned in the lockfile.

Codex was asked to implement mandate checks, show live ENS identity resolution and clear allow/hold decisions, execute a Hedera testnet swap only when its live quote clears the configured minimum, and enforce the order rules in a Tachi Solidity contract. The implementation and test files that Codex helped write are listed in the repository README. Team contribution evidence belongs in the submission when verified.
