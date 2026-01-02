# Kremetorium SDK — Security Threat Model (STRIDE)

## Scope
Kremetorium SDK is a read-only, deterministic Solana infrastructure SDK. It reads on-chain state via Solana JSON-RPC and produces normalized execution, liquidity, and economic utility signals.

### In-scope
- RPC transport and endpoint configuration
- Transaction/account reads and parsing
- Deterministic computation over RPC responses
- Error propagation and operational safety

### Out-of-scope (explicit non-goals)
- Transaction signing, submission, custody, key management
- MEV strategies, yield/portfolio abstractions
- Price oracles beyond what is directly encoded on-chain

## Trust Boundaries
- **Caller**: Provides RPC endpoint and inputs (signatures, program IDs, account IDs)
- **RPC Provider**: Untrusted by default; may be faulty, out of sync, or malicious
- **Solana Cluster**: Source of truth, but only observable via RPC

## STRIDE

### 1) Spoofing — RPC endpoint impersonation
**Threat**: An attacker provides/controls an RPC endpoint that impersonates a legitimate provider.

- **Assumptions**
  - SDK consumers may use third-party RPC endpoints.
  - TLS does not guarantee the endpoint is honest.
- **Mitigations**
  - Require explicit RPC endpoint configuration (no implicit globals).
  - Expose commitment selection and surface the RPC endpoint in configuration.
  - Prefer verifying cluster identity out-of-band (e.g., compare `getGenesisHash()` to expected) in the integrating system.
  - Avoid any write paths; spoofing cannot trigger signing/broadcast.
- **Explicit non-goals**
  - The SDK does not implement RPC pinning, certificate pinning, or endpoint attestation.

### 2) Tampering — malicious RPC data injection
**Threat**: RPC returns incorrect transaction/account data.

- **Assumptions**
  - RPC responses can be manipulated or incomplete.
- **Mitigations**
  - No silent fallbacks: missing/invalid RPC data becomes an explicit error.
  - Deterministic computations with explicit formulas; no heuristics that hide uncertainty.
  - Use `minContextSlot` (where applicable) to reduce slot drift when reading account owners for a known transaction slot.
  - Surface critical raw fields (slot, fee, compute units, decoded compute budget settings) for auditability.
- **Explicit non-goals**
  - The SDK does not cross-validate against multiple RPC providers.

### 3) Repudiation — incomplete error propagation
**Threat**: Failures are swallowed, making it impossible to prove what happened.

- **Assumptions**
  - RPC failures/rate limits happen routinely.
- **Mitigations**
  - Custom error type with stable error codes and preserved cause.
  - Do not catch-and-ignore RPC errors; always throw with actionable context.
- **Explicit non-goals**
  - The SDK does not implement persistent audit logs.

### 4) Information Disclosure — sensitive logging
**Threat**: SDK logs or exposes sensitive data in error messages.

- **Assumptions**
  - Consumers may pipe logs to third parties.
- **Mitigations**
  - No default logging.
  - Error messages avoid dumping full RPC payloads.
  - Details are structured and scoped (signature/programId), not raw account data dumps.
- **Explicit non-goals**
  - The SDK does not redact consumer-provided data beyond what it stores in errors.

### 5) Denial of Service — RPC rate-limit exhaustion
**Threat**: Unbounded RPC calls or large fan-outs (e.g., `getMultipleAccountsInfo`) cause throttling.

- **Assumptions**
  - Public RPC endpoints enforce strict rate limits.
- **Mitigations**
  - Chunk `getMultipleAccountsInfo` requests.
  - Keep methods single-purpose and caller-controlled; no background polling.
  - Fail fast with explicit errors when RPC rejects/limits.
- **Explicit non-goals**
  - The SDK does not implement retries/backoff/caching by default.

### 6) Elevation of Privilege — accidental write paths
**Threat**: SDK inadvertently exposes transaction submission or signing.

- **Assumptions**
  - Consumers may misuse libraries if exposed.
- **Mitigations**
  - No APIs that accept signers or `sendTransaction`.
  - Keep `RpcProvider` focused on read-only RPC methods.
- **Explicit non-goals**
  - The SDK does not prevent consumers from independently using `@solana/web3.js` for writes.
