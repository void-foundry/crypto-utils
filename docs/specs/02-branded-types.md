# Branded Types Spec — @thyfus-labs/crypto-utils

**Artifact:** UTILS-02
**Phase:** 2 — crypto-utils
**Plan:** 02-01

---

## Overview

| Type | Brand mechanism | Validation | Throws on failure |
|------|-----------------|------------|-------------------|
| `Address` | string brand (opaque) | EIP-55 checksum | `InvalidAddressError` |
| `PrivateKey` | class + Symbol field | 64-char hex (zod) | `InvalidPrivateKeyError` |
| `HexString` | string brand (opaque) | `0x` prefix + hex chars | (implementation detail — executor decides) |
| `ChainId` | number brand (opaque) | positive integer | (implementation detail) |
| `TxStatus` | union literal | only 3 values | TypeScript compile error |

---

## Address

- **TypeScript type:** branded string (exact branding mechanism is executor's choice — symbol brand or intersection type)
- **Constructor:** `new Address(raw: string)` — validates EIP-55 checksum per D-04
- **On valid input:** returns an `Address` wrapping the checksummed form
- **Throws:** `InvalidAddressError` (code: `'INVALID_ADDRESS'`, message: `'Address format invalid'`) if checksum fails

> **NORMATIVE:** The EIP-55 algorithm hashes the LOWERCASE ASCII HEX STRING (not the 20 binary bytes). Applying keccak256 to binary bytes produces wrong checksums — see Common Pitfalls.

**EIP-55 algorithm summary:**
1. Lowercase the address (no `0x` prefix) — produces the 40-character ASCII hex string
2. Compute keccak256 of that ASCII string (not the raw 20 bytes)
3. For each character at position `i` in the hex address: if the corresponding nibble in the hash is >= 8, uppercase the character; otherwise lowercase it

**Reference implementation note (non-normative):** The executor may use `viem.getAddress()` internally since crypto-utils uses viem compatibility. What matters is that the constructor contract (throws on bad checksum) is satisfied.

**Valid EIP-55 examples:**
- `'0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'` → valid
- `'0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359'` → valid

**Invalid examples that must throw `InvalidAddressError`:**
- `'0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed'` → throws (first `'A'` lowercased — checksum mismatch)
- `'0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359'` → throws (fully lowercase — not checksummed)

---

## PrivateKey

> **NORMATIVE:** All four contracts below are NORMATIVE. Every contract must appear as a test in TDD spec UTILS-06 (D-02).

### Normative Security Contracts

**Contract 1 — toString():** `toString()` returns `'[REDACTED]'` — never the raw key.

**Contract 2 — toJSON():** `toJSON()` returns `'[REDACTED]'` — never the raw key.

**Contract 3 — JSON.stringify:** `JSON.stringify({ pk })` where `pk` is a `PrivateKey` — output must contain `[REDACTED]` and must NOT contain any 64-char hex string.

**Contract 4 — spread safety:** `{ ...{ pk } }` where `pk` is a `PrivateKey` — the spread object, when JSON-stringified, must satisfy contract 3. The raw key must not appear in the stringified output.

### Constructor

`new PrivateKey(rawHex: string)` — validates 64-char hex via zod (D-16).

Throws `InvalidPrivateKeyError` (code: `'INVALID_PRIVATE_KEY'`, message: `'Private key format invalid'`) — OWASP-safe: the message never includes the raw value, even in internal error mode (D-17).

### Non-Normative Reference Implementation

> The following is non-normative — illustrates one way to satisfy all four contracts. The executor may choose any implementation that passes all four TDD contracts.

```typescript
const RAW_KEY = Symbol.for('internal.rawKey');

class PrivateKey {
  private readonly [RAW_KEY]: string;

  constructor(rawHex: string) {
    // zod validates 64-char hex
    const result = z.string().length(64).regex(/^[0-9a-fA-F]+$/).safeParse(rawHex);
    if (!result.success) {
      throw new InvalidPrivateKeyError();
    }
    this[RAW_KEY] = rawHex;
  }

  toString(): string {
    return '[REDACTED]';
  }

  toJSON(): string {
    return '[REDACTED]';
  }

  // Internal accessor — only for use within crypto-utils itself
  [Symbol.for('internal.rawKey')](): string {
    return this[RAW_KEY];
  }
}
```

**Internal raw key access note:** The `[Symbol.for('internal.rawKey')]()` accessor is for use ONLY within the crypto-utils package itself (signing operations, etc.). No public getter exists. Consumers never see the raw key.

**Spread-safety note:** Testing spread safety is a portfolio signal — most crypto libraries miss this. The TDD spec includes an explicit test for both `{ ...{ pk } }` and `Object.assign({}, { pk })`.

---

## HexString

- **TypeScript type:** branded string — `'0x'`-prefixed hex string
- **Implementation detail:** executor may use template literal type (`\`0x${string}\``) or a symbol brand. The behavioral contract is what matters: any value typed as `HexString` begins with `'0x'` and contains only hex characters after the prefix.
- **No constructor** — `HexString` values are produced by functions. `hashKeccak256` returns `HexString`; `signMessage` returns `{ r: HexString, s: HexString, v: number }`.
- **Type signature executors implement from:**

```typescript
type HexString = string & { readonly __brand: 'HexString' };
```

Or equivalent template literal brand:

```typescript
type HexString = `0x${string}` & { readonly __brand: 'HexString' };
```

---

## ChainId

- **TypeScript type:** branded number — positive integer
- **Using `number` brand (not bigint)** per CONTEXT.md Claude's Discretion resolution: all four specified chains have IDs ≤ 42161, well within `Number.MAX_SAFE_INTEGER`. This is noted explicitly so Phase 3 executors do not re-litigate it.
- **Viem compatibility:** viem uses `number` for `chainId` in `createPublicClient` — using a `number` brand ensures type compatibility with viem consumers (no casting needed).
- **Zod schema:** `z.number().int().positive()` (v3 API — see Zod Version Note below).

```typescript
type ChainId = number & { readonly __brand: 'ChainId' };
```

---

## TxStatus

- **TypeScript type:** `'pending' | 'confirmed' | 'failed'` — per D-03
- **This is a union literal, not a branded string.** No constructor, no class, no brand mechanism.
- **Non-normative note per D-03:** tx-indexer MAY extend internally with `'dropped'` and `'replaced'` as v2 states — the union is open for extension by consumers without changing the crypto-utils package. A `TxStatus` from crypto-utils is always one of the 3 core states.
- **Zod schema:**

```typescript
const TxStatusSchema = z.union([
  z.literal('pending'),
  z.literal('confirmed'),
  z.literal('failed'),
]);

export type TxStatus = z.infer<typeof TxStatusSchema>;
```

---

## Error Classes

Three custom error classes are exported: `InvalidAddressError`, `InvalidSignatureError`, `InvalidPrivateKeyError`.

All extend `Error`. All have a `.code: string` property (D-17).

**Two-tier error model:**

| Error class | `.code` value | User-facing message | Internal message (debug mode) |
|-------------|---------------|--------------------|-----------------------------|
| `InvalidAddressError` | `'INVALID_ADDRESS'` | `'Address format invalid'` | `'Expected EIP-55 checksummed 20-byte address'` |
| `InvalidSignatureError` | `'INVALID_SIGNATURE'` | `'Signature format invalid'` | `'Expected r/s as 32-byte hex, v as 0 or 1'` |
| `InvalidPrivateKeyError` | `'INVALID_PRIVATE_KEY'` | `'Private key format invalid'` | `'Expected 64 hex chars (32 bytes)'` — NOTE: never include the actual value in any mode |

> **NORMATIVE:** `InvalidPrivateKeyError` internal message NEVER includes the raw key value in any error mode. The two-tier model (D-17) applies to all errors; `PrivateKey` errors have an additional absolute restriction: no leakage of the key value in any mode, including debug mode, stack traces, and error serialization.

---

## Common Pitfalls

**Pitfall 1 — EIP-55 checksum applied to binary bytes instead of ASCII hex string**

- **Symptom:** `new Address('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')` throws when it should not, or accepts `'0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359'` when it should not.
- **Root cause:** keccak256 was applied to the 20 binary bytes of the address rather than the 40-character lowercase ASCII hex string. These produce entirely different hash outputs.
- **Fix:** Convert the address to lowercase, strip the `0x` prefix to get 40 ASCII characters, then compute keccak256 of those 40 ASCII characters (not the 20-byte encoding of the same number).

**Pitfall 2 — SHA-3 (Keccak-256 vs NIST SHA3-256) confusion for the checksum step**

- **Symptom:** Checksums pass for some addresses but fail for others with no apparent pattern.
- **Root cause:** Ethereum uses Keccak-256, which is the pre-standardization version of SHA-3. NIST's SHA3-256 has a different padding scheme and produces different output.
- **Fix:** Use `@noble/hashes/sha3` with `keccak_256` (not `sha3_256`). The `@noble/curves` keccak256 export also produces Ethereum-compatible output.

---

## Zod Version Note

Examples in this spec use the **zod v3 API** (`.parse()`, `z.string()`, `z.object()`, `z.literal()`, `z.union()`). If the executor installs zod v4, refer to the zod v4 migration guide at [zod.dev/v4/migration](https://zod.dev/v4/migration) — the discriminated union handling and some schema composition APIs have changed between versions.
