# Kremetorium SDK

Read-only, deterministic Solana infrastructure SDK that derives execution, liquidity, and economic utility signals exclusively from on-chain Solana state via JSON-RPC.

## Scope

Kremetorium SDK is:
- Infrastructure-grade
- Protocol-agnostic
- Deterministic and auditable (given identical RPC responses)
- Read-only by design (no signing, no transaction submission)

Kremetorium SDK is not:
- A frontend helper
- A yield/portfolio abstraction
- A transaction signing library
- A token-centric or speculative system

## Installation

```bash
npm install kremetorium-sdk
```

## Configuration

All RPC configuration is explicit. There are no implicit globals and no hidden caching.

```ts
import { v1 } from 'kremetorium-sdk';

const client = new v1.KremetoriumClient({
	rpcUrl: 'https://api.devnet.solana.com',
	commitment: 'confirmed',
	// Optional (defaults to 0):
	maxSupportedTransactionVersion: 0
});
```

## Core Modules

### `KremetoriumClient`

Single SDK entry point that composes:
- `execution`: `ExecutionReader`
- `liquidity`: `LiquidityReader`
- `economics`: `UtilityCalculator` (pure deterministic math)

### `ExecutionReader`

Reads transaction execution data:
- fee usage (lamports)
- compute unit consumption
- compute budget parameters (compute unit limit and micro-lamport CU price) decoded from on-chain instruction data

Example:

```ts
import { v1 } from 'kremetorium-sdk';

const client = new v1.KremetoriumClient({ rpcUrl: 'https://api.devnet.solana.com' });

const metrics = await client.execution.getExecutionMetrics(
	'3p5f4...base58Signature...xZ',
	{ commitment: 'confirmed' }
);

console.log(metrics.feeLamports, metrics.computeUnitsConsumed, metrics.computeBudget);
```

### `LiquidityReader`

Observes liquidity movement from transaction meta:
- per-account SOL balance deltas
- per-account SPL token balance deltas
- program-attributed liquidity flow by aggregating deltas across accounts owned by a given program ID (owner is read using `minContextSlot` anchored to the transaction’s slot)

Example:

```ts
import { v1 } from 'kremetorium-sdk';

const client = new v1.KremetoriumClient({ rpcUrl: 'https://api.devnet.solana.com' });

const lamportDeltas = await client.liquidity.getAccountLamportDeltas('3p5f4...sig...xZ');
const tokenDeltas = await client.liquidity.getTokenBalanceDeltas('3p5f4...sig...xZ');

const systemProgramFlow = await client.liquidity.getProgramLiquidityFlow({
	signature: '3p5f4...sig...xZ',
	programId: '11111111111111111111111111111111'
});
```

### `UtilityCalculator`

Deterministic economic utility signals. This module is pure math only.

Example:

```ts
import { v1 } from 'kremetorium-sdk';

const utility = v1.UtilityCalculator.computeExecutionUtility(metrics);
console.log(utility.feePerComputeUnitMicroLamports);
```

## Versioning Policy

Only versioned exports are supported.
- Import public API from `v1`.
- Breaking changes must ship under a new exported API version.

Current API version constant:
- `KREMETORIUM_SDK_API_VERSION` (exported from the package root)

## Security Assumptions

The RPC endpoint is a trust dependency and is treated as untrusted by default.

This SDK:
- Does not cross-validate across multiple RPC providers
- Does not implement retries, backoff, or caching by default
- Does not perform signing or broadcasting

See [SECURITY_THREAT_MODEL.md](SECURITY_THREAT_MODEL.md) for the STRIDE threat model.

## Audit Materials

- [AUDIT_CHECKLIST.md](AUDIT_CHECKLIST.md)
- [SECURITY_THREAT_MODEL.md](SECURITY_THREAT_MODEL.md)
- [AUDITOR_TECHNICAL_BRIEF.md](AUDITOR_TECHNICAL_BRIEF.md)

## Development

```bash
npm ci
npm run ci
```

## Non-financial Disclaimer

This SDK provides observational infrastructure signals derived from on-chain state. It does not provide financial advice, investment recommendations, or guarantees of economic outcomes.
