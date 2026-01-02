# Kremetorium SDK — External Auditor Technical Brief

## Purpose and Scope
Kremetorium SDK is a read-only, deterministic Solana infrastructure SDK that derives:
- Transaction execution signals (fees, compute units, compute budget parameters)
- Liquidity movement signals (SOL/SPL balance deltas; program-owned aggregation)
- Economic utility signals computed deterministically from the above inputs

The SDK operates exclusively on Solana on-chain state accessed via JSON-RPC.

## Explicit Non-Features
- No transaction signing
- No transaction submission/broadcast
- No custody, key management, or wallet integration
- No yield/portfolio abstraction
- No off-chain pricing assumptions

## Trust Boundaries
- RPC endpoint is explicitly configured by the integrator and treated as untrusted.
- The SDK does not cross-validate across multiple RPC providers.
- Determinism is defined as: given identical RPC responses, the SDK produces identical outputs.

## Deterministic Guarantees
- Pure calculations use explicit formulas and BigInt-based arithmetic where precision matters.
- No hidden caching or implicit global state.
- No silent fallbacks; missing data yields explicit, typed errors.

## Known Limitations
- RPC is a trust dependency; malicious RPC can supply incorrect data.
- Some signals (e.g., compute budget settings) are extracted from transaction instruction data; if the RPC omits transaction details, those signals are unavailable and the SDK errors.
- Program-level liquidity flow attribution depends on account ownership reads at (or after) the transaction’s slot via `minContextSlot`.

## Review Priorities
- Read-only enforcement: confirm the public API cannot sign or submit transactions.
- RPC trust assumptions: error propagation, `minContextSlot` usage, and no silent fallbacks.
- Deterministic math: rounding rules, BigInt correctness, and bounded outputs.
- Type safety and API stability: strict TypeScript, versioned exports, stable error codes.
- Dependency hygiene and license compliance.
