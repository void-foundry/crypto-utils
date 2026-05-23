# Consumer Guide — @thyfus-labs/crypto-utils

**Artifact:** UTILS-09
**Phase:** 2 — crypto-utils
**Plan:** 02-02

---

## Getting Started

In 5 minutes, you will sign an Ethereum message and verify that the signer is who you expect. This guide shows every export with error handling.

**Complete working example** — copy this first, then read the explanation below:

```typescript
import {
  PrivateKey,
  signMessage,
  recoverAddress,
  toCompactSignature,
  InvalidPrivateKeyError,
} from '@thyfus-labs/crypto-utils';

try {
  // 1. Create a private key (in production, read from secure storage — never hardcode)
  const pk = new PrivateKey(process.env.PRIVATE_KEY!);

  // 2. Sign a message (EIP-191 prefix applied automatically)
  const sig = signMessage('I authorize this action', pk);

  // 3. Get the compact 65-byte format for smart contracts
  const compact = toCompactSignature(sig);
  console.log('Signature:', compact); // 0x...130 hex chars

  // 4. Recover the signer address from the signature
  const signer = recoverAddress('I authorize this action', sig);
  console.log('Signed by:', signer.toString()); // 0x5aAeb6...

} catch (err) {
  if (err instanceof InvalidPrivateKeyError) {
    // err.code === 'INVALID_PRIVATE_KEY'
    console.error('Private key invalid:', err.message);
    // err.message === 'Private key format invalid' (never logs the key)
  }
}
```

---

## Branded Types

### `Address`

```typescript
import { Address, InvalidAddressError } from '@thyfus-labs/crypto-utils';

try {
  // Only valid EIP-55 checksummed addresses are accepted
  const addr = new Address('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
  // Use addr.toString() to get the string value
} catch (err) {
  if (err instanceof InvalidAddressError) {
    // err.code === 'INVALID_ADDRESS'
    // err.message === 'Address format invalid'
    // Note: err.message never includes the invalid input
  }
}

// To convert a raw lowercase address to checksummed:
// Use viem's getAddress() — it outputs a valid input for new Address()
import { getAddress } from 'viem';
const raw = '0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed';
const checksummed = getAddress(raw); // '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
const addr = new Address(checksummed);
```

### `PrivateKey`

```typescript
import { PrivateKey, InvalidPrivateKeyError } from '@thyfus-labs/crypto-utils';

try {
  const pk = new PrivateKey(process.env.PRIVATE_KEY!); // 64 hex chars
  // pk.toString() → '[REDACTED]' — never logs the key
  // JSON.stringify({ pk }) → '{"pk":"[REDACTED]"}' — safe to log
} catch (err) {
  if (err instanceof InvalidPrivateKeyError) {
    // err.code === 'INVALID_PRIVATE_KEY'
    // err.message === 'Private key format invalid'
    // IMPORTANT: err.message does not include the invalid key value
  }
}
```

### `ChainConfig`, `TxStatus`, `HexString`, `ChainId`

```typescript
import { SEPOLIA, ETHEREUM_MAINNET } from '@thyfus-labs/crypto-utils';
// Pre-built chain configs — ready to use with viem's createPublicClient
import { createPublicClient, http } from 'viem';
const client = createPublicClient({
  chain: { id: SEPOLIA.chainId, /* ... */ },
  transport: http(SEPOLIA.rpcUrl.replace('{ALCHEMY_API_KEY}', process.env.ALCHEMY_API_KEY!)),
});

import type { TxStatus, HexString, ChainId } from '@thyfus-labs/crypto-utils';
const status: TxStatus = 'confirmed'; // 'pending' | 'confirmed' | 'failed'
```

---

## Crypto Primitives

### `hashKeccak256`

```typescript
import { hashKeccak256 } from '@thyfus-labs/crypto-utils';

// String input (UTF-8 encoded)
const hash1 = hashKeccak256('hello');

// 0x-prefixed hex input (decoded as bytes)
const hash2 = hashKeccak256('0xdeadbeef');

// Uint8Array input
const hash3 = hashKeccak256(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
// hash2 === hash3 (same bytes)

// Returns HexString: '0x' + 64 hex chars
console.log(hash1); // '0x1c8aff950685c2ed...'
```

### `signMessage` and `recoverAddress`

See the Getting Started example above — these are the primary use case.

Additional error handling:

```typescript
import { signMessage, recoverAddress, InvalidSignatureError } from '@thyfus-labs/crypto-utils';

try {
  // If signature is malformed:
  const bad = recoverAddress('message', { r: '0xinvalid', s: '0x' + 'b'.repeat(64), v: 0 });
} catch (err) {
  if (err instanceof InvalidSignatureError) {
    // err.code === 'INVALID_SIGNATURE'
    // err.message === 'Signature format invalid'
  }
}
```

---

## Zod Schemas (Runtime Validation)

```typescript
import {
  BlockchainTx, TokenTransfer, TxReceipt, ChainConfig
} from '@thyfus-labs/crypto-utils';

// Parse and validate data from an external source (e.g., tx-indexer API response)
try {
  const tx = BlockchainTx.parse(apiResponse); // throws ZodError if invalid
  console.log(tx.hash, tx.blockNumber); // typed and validated
} catch (err) {
  // err is a ZodError — contains field-level validation failures
  // This is a ZodError, not one of the custom error classes
}

// Alternatively: safe parse (no throw)
const result = BlockchainTx.safeParse(apiResponse);
if (result.success) {
  const tx = result.data; // fully typed
}
```

---

## Common Pitfalls

1. **SHA-3 vs keccak256** — if you need keccak256 directly (not via hashKeccak256), use `keccak_256` from `@noble/hashes/sha3`, NOT `sha3_256`. They produce different outputs for the same input. This is only relevant if you bypass the crypto-utils API.

2. **EIP-191 prefix double-application** — do NOT pre-hash the message before calling signMessage or recoverAddress. The EIP-191 prefix is applied automatically. Pre-hashing causes recoverAddress to return a wrong address.

3. **PrivateKey never in process.env directly** — read the key, validate it with `new PrivateKey()`, then use the PrivateKey object. The validation step catches format errors early. Never log the raw key string.

4. **ChainConfig RPC URL template** — `{ALCHEMY_API_KEY}` is a template placeholder. Replace with `rpcUrl.replace('{ALCHEMY_API_KEY}', process.env.ALCHEMY_API_KEY!)` at runtime.

---

## TypeScript Configuration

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

crypto-utils is built with `exactOptionalPropertyTypes: true`. Consumers must also enable strict mode for the branded types to provide full compile-time protection. Without strict mode, the brands can be bypassed via unsafe casts.
