---
date: 2026-05-16
status: accepted
tags: [adr, crypto-utils, cryptography]
---

# ADR-001: Why @noble/curves Over Alternatives

**Status:** Accepted
**Date:** 2026-05-16
**Requirement:** UTILS-07

---

## Context and Problem Statement

@thyfus-labs/crypto-utils requires a secp256k1 ECDSA implementation for `signMessage` and `recoverAddress`, and a keccak256 implementation for `hashKeccak256` and for EIP-55 address checksum. Ethereum address derivation (used by hd-wallet-core) additionally requires secp256k1 scalar multiplication (public key from private key). The implementation must be pure TypeScript/JavaScript (no native bindings), audited by a third party, and actively maintained. The target environments are Node.js 20+ and modern bundlers (Vite, webpack 5, esbuild). React Native is out of scope for v1.

## Decision Drivers

- Security: third-party audit by a recognized firm (not just self-reported)
- Zero CVEs: long-term clean record
- No native bindings: pure JS/TS avoids native compilation in CI and on Render free tier
- viem compatibility: viem v2 uses this library internally — demonstrating the same choice is a portfolio signal
- Tree-shakeability: consumers should not pay for curves they don't use
- Maintenance: library must be actively maintained or have a clear succession path

## Considered Options

- `@noble/curves` (recommended)
- `@noble/secp256k1` (predecessor, secp256k1-only)
- `ethereumjs-util` / `@ethereumjs/util`
- Roll-your-own secp256k1

## Decision Outcome

Chosen: `@noble/curves`. It is the only option with three independent security audits from recognized firms, zero CVEs, no native bindings, and direct use by viem — the primary Ethereum client in the thyfus-labs stack.

## Pros and Cons of the Options

### `@noble/curves` (chosen)

**Security audit table:**

| Firm | Date | Scope | Version Audited | Funded By |
|------|------|-------|-----------------|-----------|
| Trail of Bits | February 2023 | Abstract modules + secp256k1 | 0.7.3 | Ryan Shea |
| Kudelski Security | September 2023 | StarkNet modules (abstract, modular, poseidon) | 1.2.0 | Starkware |
| Cure53 | September 2024 | ed25519, ed448, bls12-381, bn254, hash-to-curve | 1.6.0 | OpenSats |

**CVE history:** Zero CVEs disclosed as of 2026-05-16. Source: paulmillr.com/noble/

**Bundle size table:**

| Build | Gzipped size | npm unpacked |
|-------|-------------|-------------|
| Full @noble/curves (all curves) | 32KB | 1.83MB |
| secp256k1-only build (tree-shaken) | 11KB | — |

**Pros:**
- Three independent security audits from recognized firms (Trail of Bits, Kudelski, Cure53)
- Zero CVEs — clean history since inception
- Pure TypeScript/JavaScript — no native bindings, no node-gyp in CI
- Used internally by viem — demonstrating this choice signals alignment with modern wallet tooling
- Provides both secp256k1 and keccak256 (via @noble/hashes companion) — single ecosystem for all crypto-utils primitives
- Tree-shakeable — consumers who import only hashKeccak256 do not bundle the signing code

**Cons:**
- v2 is ESM-only (see Consequences) — requires Node.js 20+ or a polyfill for CJS consumers
- Larger unpacked size (1.83MB) vs targeted alternatives — acceptable because tree-shaking reduces actual bundle
- Not a "household name" to non-crypto engineers — some reviewers may not recognize it without the audit table

### `@noble/secp256k1` (predecessor)

**Pros:**
- 5KB gzipped — smallest secp256k1-only option
- Same author (Paul Miller), same audit story

**Cons:**
- `@noble/curves` is the official recommended successor — the secp256k1 package's README explicitly says "consider using @noble/curves instead"
- Does not include keccak256 — would need @noble/hashes anyway, so two packages required for crypto-utils
- Fewer features: no MSM (multi-scalar multiplication), no DER encoding helper, no endomorphism optimization
- Async signing API in v1 was deprecated; v2 introduced breaking changes — less stable history

### `ethereumjs-util` / `@ethereumjs/util`

**Pros:**
- Part of the official EthereumJS monorepo
- Provides `ecrecover` function familiar to Ethereum developers

**Cons:**
- Heavy dependency tree — pulls in the full @ethereumjs monorepo chain
- Not tree-shakeable in the same way as @noble
- Internally now delegates to @noble anyway — adding a wrapper layer
- Not the pattern used by modern wallet tools (Wagmi, RainbowKit, permissionless.js all use @noble directly)

### Roll-your-own secp256k1

**Pros:**
- Full control over implementation

**Cons:**
- Side-channel attacks: non-constant-time implementations leak private key bits through timing — this is a known exploit class against naive EC implementations
- RFC 6979 deterministic nonce: non-trivial to implement correctly; errors lead to nonce reuse which destroys ECDSA security (PlayStation 3 hack was caused by this)
- Red flag for wallet employers: demonstrates a fundamental misunderstanding of when to use audited libraries vs custom code
- Opportunity cost: implementing secp256k1 correctly takes weeks; crypto-utils portfolio value is in the application layer, not the primitive

## Consequences

Accepted trade-offs of choosing @noble/curves:

1. **ESM-only in v2:** `@noble/curves` v2.x is ESM-only. In environments without WebCrypto (`crypto.subtle`) — some React Native setups, old Bun versions — a polyfill for `getRandomValues` is needed. For thyfus-labs v1, the target environments (Node.js 20+, modern bundlers) provide WebCrypto natively. This trade-off is accepted for v1. Note: the CLAUDE.md pins `@noble/curves ^1.8` (v1 series, still available and maintained); Phase 3 will decide whether to upgrade to v2 when implementing.

2. **No @noble type re-exports:** Per D-05, @noble internal types are not re-exported from crypto-utils. If @noble/curves changes a type in a major version, crypto-utils consumers are insulated — they import from crypto-utils, not @noble. Trade-off: crypto-utils must maintain its own type definitions.

3. **tsdown migration path:** @noble/curves is moving toward ESM-first distribution. As the ecosystem shifts, tsdown (tsup's successor) becomes more relevant for the build pipeline — see ADR-002.
