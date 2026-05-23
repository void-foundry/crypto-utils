# PRD — @thyfus-labs/crypto-utils

**Artifact:** UTILS-01
**Phase:** 2 — crypto-utils
**Plan:** 02-01

---

## What It Is

`@thyfus-labs/crypto-utils` is the shared TypeScript package that provides branded types (`Address`, `HexString`, `PrivateKey`, `ChainId`, `TxStatus`), zod-validated runtime schemas (`ChainConfig`, `BlockchainTx`, `TokenTransfer`, `TxReceipt`), and synchronous crypto primitives (`signMessage`, `hashKeccak256`, `recoverAddress`) for all repos in the thyfus-labs Ethereum wallet suite.

---

## Complete Exports Table

> **NORMATIVE:** Single entry point per D-06: `import { ... } from '@thyfus-labs/crypto-utils'`. No subpath exports.

| Export Name | Export Type | Spec | Purpose |
|-------------|-------------|------|---------|
| `signMessage` | function | UTILS-05 | Sign a message with EIP-191 prefix |
| `hashKeccak256` | function | UTILS-05 | Hash a string or bytes with keccak256 |
| `recoverAddress` | function | UTILS-05 | Recover signer address from signed message |
| `toCompactSignature` | function | UTILS-05 | Convert {r,s,v} to 65-byte hex (helper) |
| `Address` | branded class | UTILS-02 | EIP-55 checksummed Ethereum address |
| `PrivateKey` | branded class | UTILS-02 | Private key with [REDACTED] serialization |
| `HexString` | branded type | UTILS-02 | 0x-prefixed hex string |
| `ChainId` | branded type | UTILS-02 | Chain ID as positive integer (number brand, not bigint — all four specified chains have IDs ≤ 42161, well within Number.MAX_SAFE_INTEGER; viem uses `number` for chainId, so number brand ensures type compatibility with no casting needed) |
| `TxStatus` | union literal | UTILS-02 | `'pending' \| 'confirmed' \| 'failed'` |
| `ChainConfig` | zod schema + type | UTILS-03 | Per-chain configuration with RPC, explorer URL, native token |
| `BlockchainTx` | zod schema + type | UTILS-04 | Full transaction record |
| `TokenTransfer` | zod schema + type | UTILS-04 | ERC-20/ERC-721 transfer event |
| `TxReceipt` | zod schema + type | UTILS-04 | Transaction receipt with logs |
| `InvalidAddressError` | error class | UTILS-02 | Thrown by Address constructor on invalid input |
| `InvalidSignatureError` | error class | UTILS-05 | Thrown by recoverAddress on malformed signature |
| `InvalidPrivateKeyError` | error class | UTILS-05 | Thrown on private key format failure |

---

## Semver Contract

The following semver policy applies to `@thyfus-labs/crypto-utils`:

- **MAJOR:** Any breaking change to exported types or function signatures. Renaming an export, changing a function's parameter types, removing a field from a schema — all MAJOR.
- **MINOR:** New exports added (no existing exports changed). Adding a new branded type, a new error class, or a new utility function — MINOR.
- **PATCH:** Bug fixes; no behavior change for valid inputs. Fixing an EIP-55 edge case, correcting an internal error message — PATCH.

**Internal dependency policy:** `@noble/curves` internal types are NOT part of the public API (D-05). A `@noble` version bump that does not change crypto-utils exported types is not a semver event. Consumers must never import from `@noble/*` directly through this package — only through the package's own exports.

---

## Installation and Consumption Example

```bash
npm install @thyfus-labs/crypto-utils
```

Canonical import (single entry point, D-06, D-07):

```typescript
import {
  Address, PrivateKey, HexString, ChainId, TxStatus,
  ChainConfig, BlockchainTx, TokenTransfer, TxReceipt,
  signMessage, hashKeccak256, recoverAddress, toCompactSignature,
  InvalidAddressError, InvalidSignatureError, InvalidPrivateKeyError,
} from '@thyfus-labs/crypto-utils';
```

---

## Non-Goals

The following are explicitly out of scope for `@thyfus-labs/crypto-utils`:

- **No BIP-32/39 mnemonic generation** — that is `hd-wallet-core`
- **No network calls, no RPC client** — use viem directly in consumer repos
- **No wallet state management, no nonce tracking** — consumer responsibility
- **No re-exports of @noble types** — internal implementation detail (D-05); consumers who need secp256k1 primitives install `@noble/curves` themselves
- **No subpath exports** (D-06) — `@thyfus-labs/crypto-utils/types` does not exist; all exports from the package root
- **No async operations** — all functions are synchronous (D-12); crypto operations (signing, hashing) are CPU-bound and do not require async
- **No ethers.js or web3.js** — the package is blockchain-client-agnostic by design; downstream repos choose their own RPC client

---

## Architecture Note

Per D-31, the crypto-utils README must include an Architecture section with a Mermaid diagram. The following diagram prescribes the content for the executor who writes the README:

```mermaid
flowchart TD
    Consumers["Consumer Repos\n(tx-indexer, hd-wallet-core,\nsmart-wallet, crypto-tax)"]
    Utils["@thyfus-labs/crypto-utils\n(single entry point)"]
    Types["Branded Types\nAddress · HexString · PrivateKey\nChainId · TxStatus"]
    Schemas["Zod Schemas\nChainConfig · BlockchainTx\nTokenTransfer · TxReceipt"]
    Primitives["Crypto Primitives\nsignMessage · hashKeccak256\nrecoverAddress"]
    Noble["@noble/curves\n(secp256k1, keccak256)"]
    Consumers -->|"import { ... }"| Utils
    Utils --> Types
    Utils --> Schemas
    Utils --> Primitives
    Primitives -->|internal only| Noble
```

Per D-32, Alchemy/npm/Render do not appear in this diagram. Per D-05, `@noble` is shown as internal-only — consumers do not import it directly through this package.

---

## Verification Checklist

After implementing the package, verify:

1. All 16 exports are present in `src/index.ts`
2. `grep -q "export \*" src/index.ts` returns non-zero (no wildcard re-exports — all exports explicitly named)
3. `import { secp256k1 } from '@thyfus-labs/crypto-utils'` fails to compile (D-05: @noble types are not re-exported)
4. `npm pack --dry-run` shows only `dist/` files plus `package.json` and `README.md`
