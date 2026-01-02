# Kremetorium SDK — Audit Checklist

This checklist is intended to be reviewed and signed off by an external auditor.

## 1) Dependency Hygiene
- [ ] `package.json` uses minimal dependencies required for read-only Solana RPC reads and deterministic decoding.
- [ ] `npm audit` is executed in CI (`npm run audit`) at `--audit-level=high --omit=dev`.
- [ ] Dependency licenses are compatible with MIT distribution.

## 2) Type Safety
- [ ] TypeScript `strict: true` is enabled.
- [ ] No `any` is used in exported APIs (internal narrow `unknown` parsing is acceptable with explicit validation).
- [ ] `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` enabled.

## 3) API Stability
- [ ] Only versioned exports are exposed (`v1`).
- [ ] Public types are stable and documented.
- [ ] Breaking changes require incrementing the exported API version.

## 4) Read-Only Enforcement
- [ ] SDK exposes no signing, key management, or transaction submission methods.
- [ ] `RpcProvider` only wraps read-only RPC methods.

## 5) RPC Trust Assumptions
- [ ] RPC endpoint is explicitly configured; no hidden globals.
- [ ] No implicit caching or retries that could hide inconsistent reads.
- [ ] `minContextSlot` is used where necessary to reduce slot drift for transaction-linked reads.

## 6) Deterministic Economic Logic
- [ ] Utility computations are deterministic and use explicit formulas.
- [ ] BigInt arithmetic is used for fee-per-CU and priority fee estimates.
- [ ] Rounding behavior is documented and test-covered.

## 7) Error Handling
- [ ] All RPC errors are surfaced (no swallowed errors).
- [ ] Errors use stable error codes.
- [ ] Errors are actionable (include signature/programId context where relevant).

## 8) Documentation Completeness
- [ ] README documents purpose, installation, configuration, modules, and examples.
- [ ] Security threat model (STRIDE) exists and matches implementation.
- [ ] Auditor technical brief exists and matches implementation.

## 9) CI Gate Criteria
- [ ] `npm run ci` passes (typecheck, lint, tests, build, audit, unused exports check).
- [ ] CI failures block release tagging.

## 10) Deterministic Test Outputs
- [ ] Unit tests cover deterministic math and utility calculations.
- [ ] Integration tests only assert invariants (structure/monotonic properties), not changing chain constants.

## Audit Sign-off
- Auditor name:
- Date:
- Commit hash reviewed:
- Notes:
