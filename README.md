# 🔐 crypto-utils

[![npm version](https://img.shields.io/npm/v/@void-foundry/crypto-utils.svg)](https://www.npmjs.com/package/@void-foundry/crypto-utils)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![CI](https://github.com/void-foundry/crypto-utils/actions/workflows/ci.yml/badge.svg)](https://github.com/void-foundry/crypto-utils/actions/workflows/ci.yml)

**Shared cryptographic primitives, branded types, and zod-validated schemas** for all services in the void-foundry ecosystem.

---

## What It Is

`@void-foundry/crypto-utils` is the shared TypeScript package that provides branded types (`Address`, `HexString`, `PrivateKey`, `ChainId`, `TxStatus`), zod schemas (`ChainConfig`, `BlockchainTx`, `TokenTransfer`, `TxReceipt`), and synchronous crypto primitives (`signMessage`, `hashKeccak256`, `recoverAddress`) for every repo in the void-foundry wallet suite.

**One entry point.** No subpath exports. Every consumer imports from the root.

---

## Architecture

```mermaid
flowchart TD
    Consumers["Consumer Repos\n(tx-indexer, hd-wallet-core,\nsmart-wallet, crypto-tax)"]
    Utils["@void-foundry/crypto-utils\n(single entry point)"]
    Types["Branded Types\nAddress · HexString · PrivateKey\nChainId · TxStatus"]
    Schemas["Zod Schemas\nChainConfig · BlockchainTx\nTokenTransfer · TxReceipt"]
    Primitives["Crypto Primitives\nsignMessage · hashKeccak256\nrecoverAddress · toCompactSignature"]
    Noble["@noble/curves\n(secp256k1, keccak256)\nInternal — NOT re-exported"]
    Consumers -->|"import { ... }"| Utils
    Utils --> Types
    Utils --> Schemas
    Utils --> Primitives
    Primitives -->|internal only| Noble
```

**How it works:** All consumer repos depend on crypto-utils via npm. The package exports 16 symbols from a single entry point: branded types for compile-time type safety, zod schemas for runtime validation, and cryptographic primitives (all synchronous). @noble/curves is internal — consumers never import from it directly through this package.

---

## Complete Exports

### Branded Types

| Export | Type | Purpose | Example |
|--------|------|---------|---------|
| `Address` | class | EIP-55 checksummed Ethereum address | `new Address('0x5aAeb6...BeAed')` |
| `PrivateKey` | class | 256-bit private key with `[REDACTED]` serialization | `new PrivateKey('a'.repeat(64))` |
| `HexString` | branded string | 0x-prefixed hex value | `'0xdeadbeef'` |
| `ChainId` | branded number | Ethereum chain ID (1, 137, 42161, 11155111, etc.) | `1` |
| `TxStatus` | union | Transaction status | `'pending' \| 'confirmed' \| 'failed'` |

### Crypto Primitives (Synchronous)

| Export | Signature | Purpose |
|--------|-----------|---------|
| `signMessage` | `(message: string, privateKey: PrivateKey) => { r, s, v }` | EIP-191 signed message |
| `recoverAddress` | `(message: string, sig: { r, s, v }) => Address` | Recover signer from signature |
| `hashKeccak256` | `(input: string \| Uint8Array) => HexString` | Keccak-256 hash |
| `toCompactSignature` | `(sig: { r, s, v }) => HexString` | 65-byte hex format for contracts |

### Error Classes

| Export | Code | Message | Context |
|--------|------|---------|---------|
| `InvalidAddressError` | `'INVALID_ADDRESS'` | `'Address format invalid'` | EIP-55 checksum mismatch |
| `InvalidSignatureError` | `'INVALID_SIGNATURE'` | `'Signature format invalid'` | Malformed r/s/v |
| `InvalidPrivateKeyError` | `'INVALID_PRIVATE_KEY'` | `'Private key format invalid'` | Not 64 hex chars |

### Zod Schemas & Types

| Export | Purpose |
|--------|---------|
| `ChainConfig` | Per-chain metadata (RPC URL, explorer, native token, block time) |
| `BlockchainTx` | Full transaction record (hash, from/to, value, gas, status, timestamp) |
| `TokenTransfer` | ERC-20/ERC-721 transfer event (token address, from/to, value/tokenId) |
| `TxReceipt` | Transaction receipt with logs |

### Pre-built Chain Configs

```typescript
import { ETHEREUM_MAINNET, ARBITRUM_ONE, POLYGON, SEPOLIA } from '@void-foundry/crypto-utils';
```

---

## Installation

```bash
npm install @void-foundry/crypto-utils
```

Node.js 18+ required. Works with ESM and CommonJS.

---

## Quick Start — Sign & Verify a Message

```typescript
import {
  PrivateKey,
  signMessage,
  recoverAddress,
  InvalidPrivateKeyError,
} from '@void-foundry/crypto-utils';

try {
  // 1. Create a private key from environment (never hardcode)
  const pk = new PrivateKey(process.env.PRIVATE_KEY!);

  // 2. Sign a message (EIP-191 prefix applied automatically)
  const sig = signMessage('I authorize this action', pk);
  // → { r: '0x...', s: '0x...', v: 0 }

  // 3. Recover the signer address
  const signer = recoverAddress('I authorize this action', sig);
  console.log('Signed by:', signer.toString()); // '0x5aAeb6...'

} catch (err) {
  if (err instanceof InvalidPrivateKeyError) {
    console.error('Invalid key:', err.message);
    // err.message is OWASP-safe; never includes the key value
  }
}
```

---

## Usage by Type

### Working with Addresses

```typescript
import { Address, InvalidAddressError } from '@void-foundry/crypto-utils';

// Constructor validates EIP-55 checksum
try {
  const addr = new Address('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
  console.log(addr.toString()); // checksummed address
} catch (err) {
  if (err instanceof InvalidAddressError) {
    console.error('Bad checksum');
  }
}

// Tip: use viem's getAddress() to generate valid input
import { getAddress } from 'viem';
const addr = new Address(getAddress('0x5aaeb6...'));
```

### Hashing with Keccak-256

```typescript
import { hashKeccak256 } from '@void-foundry/crypto-utils';

// UTF-8 string
const h1 = hashKeccak256('hello'); // '0x1c8aff...'

// Hex bytes (0x-prefixed treated as hex)
const h2 = hashKeccak256('0xdeadbeef');

// Raw bytes
const h3 = hashKeccak256(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
// h2 === h3
```

### Validating Transaction Data

```typescript
import { BlockchainTx, TokenTransfer, TxReceipt } from '@void-foundry/crypto-utils';

// Parse and validate data from tx-indexer or RPC
const txData = {
  hash: '0x...',
  blockHash: '0x...',
  blockNumber: 12345n,
  // ... other fields
};

try {
  const tx = BlockchainTx.parse(txData); // throws ZodError if invalid
  console.log(tx.value); // bigint
  console.log(tx.status); // 'confirmed'
} catch (err) {
  console.error('Invalid transaction:', err);
}

// Safe parse (no throw)
const result = BlockchainTx.safeParse(txData);
if (result.success) {
  const tx = result.data;
}
```

### Using Chain Configs

```typescript
import { SEPOLIA, ETHEREUM_MAINNET } from '@void-foundry/crypto-utils';
import { createPublicClient, http } from 'viem';

const config = SEPOLIA;
// { chainId: 11155111, name: 'Sepolia', rpcUrl, blockExplorerUrl, nativeToken, blockTime }

const client = createPublicClient({
  chain: { id: config.chainId },
  transport: http(
    config.rpcUrl.replace('{ALCHEMY_API_KEY}', process.env.ALCHEMY_API_KEY!)
  ),
});

// Use config.blockExplorerUrl to render transaction links
console.log(`${config.blockExplorerUrl}/tx/${txHash}`);
```

---

## Schema Reference

### `ChainConfig`

```typescript
export type ChainConfig = {
  chainId: number;
  name: string;
  rpcUrl: string;           // Template: {ALCHEMY_API_KEY} placeholder
  blockExplorerUrl: string; // Shared field name across all services
  nativeToken: {
    symbol: string;
    decimals: 18;           // Always 18 for EVM chains
  };
  blockTime: number;        // Approximate seconds between blocks
};
```

### `BlockchainTx`

Full transaction with status. Uses `bigint` for numeric values to prevent precision loss on large block numbers and amounts.

```typescript
export type BlockchainTx = {
  hash: string;
  blockHash: string;
  blockNumber: bigint;
  transactionIndex: number;
  from: string;             // Checksummed address
  to: string | null;        // null = contract creation
  value: bigint;            // Wei
  gasPrice: bigint | null;  // null on EIP-1559 txs
  maxFeePerGas: bigint | null;
  maxPriorityFeePerGas: bigint | null;
  gasLimit: bigint;
  gasUsed: bigint;
  nonce: number;
  input: string;            // Calldata
  status: TxStatus;         // 'pending' | 'confirmed' | 'failed'
  chainId: number;
  timestamp: number;        // Unix seconds
};
```

### `TokenTransfer`

Represents ERC-20 Transfer or ERC-721 Transfer event.

```typescript
export type TokenTransfer = {
  transactionHash: string;
  logIndex: number;
  blockNumber: bigint;
  blockHash: string;
  tokenAddress: string;     // Checksummed
  from: string;
  to: string;
  value: bigint;            // Raw units (apply token decimals externally)
  tokenId: bigint | null;   // null for ERC-20
  tokenStandard: 'ERC-20' | 'ERC-721';
  chainId: number;
};
```

### `TxReceipt`

Full receipt with logs (including `removed` flag for reorg detection).

```typescript
export type TxReceipt = {
  transactionHash: string;
  blockHash: string;
  blockNumber: bigint;
  transactionIndex: number;
  from: string;
  to: string | null;
  contractAddress: string | null;   // Non-null only on contract creation
  gasUsed: bigint;
  effectiveGasPrice: bigint;
  status: 0 | 1;                    // 1 = success, 0 = failure
  logs: Array<{
    address: string;
    topics: string[];
    data: string;
    logIndex: number;
    transactionHash: string;
    blockHash: string;
    blockNumber: bigint;
    removed: boolean;               // Set if reorg'd out
  }>;
  logsBloom: string;
  cumulativeGasUsed: bigint;
};
```

---

## Key Design Decisions

- **No async functions** — all crypto operations are synchronous (EIP-191 signing is CPU-bound)
- **All functions use `@noble/curves`** internally for secp256k1 and keccak256 — three independent security audits, zero CVEs
- **No @noble re-exports** — @noble types are internal; consumers never import directly from @noble through this package
- **Two-tier error model** — user-facing messages are OWASP-safe; private key errors never expose the key value in any error mode
- **Dual CJS + ESM output** — works everywhere: Node.js, Vite, Next.js, old CJS consumers
- **Zod for runtime validation** — all schemas can be used with `.parse()` or `.safeParse()`

See [ADR-001: Why @noble/curves](./docs/adr/ADR-001.md) and [ADR-002: Dual CJS/ESM with tsup](./docs/adr/ADR-002.md) for full context.

---

## Common Pitfalls

1. **EIP-191 prefix applied automatically** — do NOT pre-hash messages before `signMessage` or `recoverAddress`. The prefix is applied internally.

2. **Keccak-256 vs SHA-3** — if you need keccak256 directly (not via `hashKeccak256`), use `keccak_256` from `@noble/hashes/sha3`, NOT `sha3_256`. Ethereum uses pre-NIST keccak. This is only relevant if you bypass the crypto-utils API.

3. **PrivateKey is [REDACTED]** — `pk.toString()` always returns `'[REDACTED]'`. Never log the raw key. `JSON.stringify({ pk })` is safe.

4. **Address must be EIP-55 checksummed** — `new Address('0x5aaeb6...')` (lowercase) throws. Use `viem.getAddress()` to checksum raw addresses first.

5. **ChainConfig RPC URL has a template** — `{ALCHEMY_API_KEY}` is not literal. Replace at runtime: `rpcUrl.replace('{ALCHEMY_API_KEY}', process.env.ALCHEMY_API_KEY!)`

---

## Development

```bash
# Install
npm install

# Test
npm test

# Type check
npm run typecheck

# Build
npm run build

# Lint
npm run lint

# Security audit
npm audit --audit-level=high
```

All repos in void-foundry run `npm audit` in CI — supply chain security applies to the full JavaScript dependency graph, not just Solidity contracts.

---

## TypeScript Configuration

Consumer projects must use `strict: true` and `exactOptionalPropertyTypes: true` for full type safety with branded types:

```json
{
  "compilerOptions": {
    "strict": true,
    "exactOptionalPropertyTypes": true,
    "target": "ES2022",
    "moduleResolution": "bundler"
  }
}
```

---

## Semver Policy

- **MAJOR:** Breaking change to any exported type or function signature
- **MINOR:** New exports added (no changes to existing)
- **PATCH:** Bug fixes, internal improvements

---

## License

MIT — see [LICENSE](./LICENSE)
