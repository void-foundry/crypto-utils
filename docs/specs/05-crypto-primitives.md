# Crypto Primitives Spec — @thyfus-labs/crypto-utils

**Artifact:** UTILS-05
**Phase:** 2 — crypto-utils
**Plan:** 02-02

---

This spec documents the three cryptographic functions exported by @thyfus-labs/crypto-utils: `hashKeccak256`, `signMessage`, and `recoverAddress`, plus the `toCompactSignature` helper. All functions are synchronous (D-12). All functions use `@noble/curves` internally — this is not re-exported. Zod validates inputs at every function entry (D-16); semantic failures throw custom error classes (D-17). Two-tier error model applies: internal errors have full context for debugging; user-facing errors are OWASP-safe and never leak sensitive values.

## Two-Tier Error Model

| Error class | `.code` | User-facing message | Internal message | Notes |
|-------------|---------|--------------------|--------------------|-------|
| `InvalidAddressError` | `'INVALID_ADDRESS'` | `'Address format invalid'` | `'Expected EIP-55 checksummed 40-char hex address'` | |
| `InvalidSignatureError` | `'INVALID_SIGNATURE'` | `'Signature format invalid'` | `'Expected r/s as 0x-prefixed 32-byte hex, v as 0 or 1'` | |
| `InvalidPrivateKeyError` | `'INVALID_PRIVATE_KEY'` | `'Private key format invalid'` | `'Expected 64 hex chars (32 bytes)'` | NEVER include the key value in any mode |

NORMATIVE callout: OWASP Error Handling rule (D-17, per OWASP Error Handling Cheat Sheet): user-facing error messages must not include stack traces, the input value that caused the error, or internal state. `InvalidPrivateKeyError` never includes the key value even in internal debug mode.

---

## hashKeccak256

**Signature:** `hashKeccak256(input: string | Uint8Array): HexString`

**Synchronous:** yes (D-12)

**Dependencies:** `@noble/hashes` — `keccak_256` function. NOT `sha3_256`. These produce different outputs.

### Input Handling (D-13)

- If input is `Uint8Array`: hash the bytes directly
- If input is `string` AND starts with `'0x'` (case-insensitive): parse as hex bytes, hash the decoded bytes
- If input is `string` AND does not start with `'0x'`: UTF-8 encode, hash the encoded bytes
- Zod validation: if input is string starting with `'0x'`, validate that all subsequent characters are hex (`[0-9a-fA-F]`); throw a validation error if malformed. Implementation detail: executor chooses error type for malformed hex input.

### Return

`HexString` — `'0x'`-prefixed lowercase hex string, 32 bytes (64 hex chars after `'0x'`).

### Error Behavior (D-16)

Zod validates input type at entry. No custom error for valid-shaped input — keccak256 does not throw for any valid byte array.

### Security Rationale

- CRITICAL: Use `keccak_256` from `@noble/hashes/sha3`, NOT `sha3_256`. Ethereum locked in pre-NIST keccak in 2012. After NIST standardized SHA-3 in 2014, the padding byte changed (0x01 → 0x06), making keccak256 and sha3_256 produce different outputs for the same input. Any code that uses `sha3_256` for Ethereum address work will produce wrong addresses silently.
- The `@noble/hashes` package exports BOTH `keccak_256` and `sha3_256`. Importing the wrong one is a common mistake. The spec names `keccak_256` explicitly.

### Example

```typescript
import { hashKeccak256 } from '@thyfus-labs/crypto-utils';

// UTF-8 string input
const hash1 = hashKeccak256('hello');
// → '0x1c8aff950685c2ed4bc3174f3472287b56d9517b9c948127319a09a7a36deac8'

// Empty string — ground-truth vector (D-21)
const hash2 = hashKeccak256('');
// → '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'
// [ASSUMED: executor must verify against @noble/hashes before finalizing]

// Hex bytes input (0x-prefixed treated as hex)
const hash3 = hashKeccak256('0xdeadbeef');
// → hash of the 4 bytes [0xde, 0xad, 0xbe, 0xef]

// Uint8Array input
const hash4 = hashKeccak256(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
// hash3 === hash4 (same bytes, different input form)
```

---

## signMessage

**Signature:** `signMessage(message: string, privateKey: PrivateKey): { r: HexString; s: HexString; v: number }`

**Synchronous:** yes (D-12)

**Dependencies:** `@noble/curves` — `secp256k1.sign()`; `hashKeccak256` from this package for the prefix hash

### EIP-191 Prefix (D-14) — NORMATIVE

The function MUST apply the EIP-191 personal_sign prefix AUTOMATICALLY. The prefix format is:

```
\x19Ethereum Signed Message:\n{byteLength}
```

where `{byteLength}` is the UTF-8 encoded byte count of the message (NOT the character count).

The full signed payload is: `keccak256(prefix_bytes || message_bytes)`.

Why automatic (D-14): "Prevents a developer from accidentally signing a raw transaction hash as a personal message. If EIP-191 prefix were opt-in, a caller who forgets it would sign a raw hash — which could be used as a valid transaction signature. Automatic prefix makes the safe path the default path."

### Full Step-by-Step Algorithm

1. UTF-8 encode `message` → `messageBytes: Uint8Array`
2. Construct prefix string: `\x19Ethereum Signed Message:\n${messageBytes.length}`
3. UTF-8 encode prefix → `prefixBytes: Uint8Array`
4. Concatenate: `payload = prefixBytes || messageBytes`
5. `digest = keccak256(payload)` — 32-byte hash
6. `sig = secp256k1.sign(digest, rawPrivateKey)` — using RFC 6979 deterministic nonce
7. Return `{ r: '0x' + sig.r.toString(16).padStart(64, '0'), s: '0x' + sig.s.toString(16).padStart(64, '0'), v: sig.recovery }`

NORMATIVE note on byte length vs character length (Pitfall 4): "For ASCII messages these are equal. For multi-byte UTF-8 characters (e.g., emoji, CJK characters) the byte length exceeds the character count. The prefix must use byte length to match Ethereum's original `personal_sign` behavior."

### Return

`{ r: HexString, s: HexString, v: number }` where r and s are 0x-prefixed 32-byte hex strings and v is 0 or 1 (recovery parameter — not 27 or 28; legacy Ethereum added 27 but modern usage is 0/1).

### Error Behavior (D-16, D-17)

- Zod validates that `message` is a string and `privateKey` is a PrivateKey instance
- Throws `InvalidPrivateKeyError` if the private key is outside the valid secp256k1 scalar range [1, n-1] — message: `'Private key format invalid'` (OWASP-safe; no key value in any error mode)

### Security Rationale

- RFC 6979: `@noble/curves` uses deterministic nonce derivation (RFC 6979). No external randomness needed for signing. This prevents nonce reuse attacks that have historically broken ECDSA implementations (PlayStation 3 hack, Bitcoin transaction malleability).
- `signMessage` does NOT support signing arbitrary bytes — use it for human-readable messages. For signing transaction digests, the tx-indexer or smart-wallet bundler should use the @noble signing API directly with appropriate domain separation.

### Helper: `toCompactSignature`

`toCompactSignature(sig: { r: HexString; s: HexString; v: number }): HexString`

- Concatenates r (32 bytes) + s (32 bytes) + v (1 byte) → 65-byte hex string, `'0x'`-prefixed
- This is the format expected by most Ethereum tools and smart contracts that verify signatures
- Example: `toCompactSignature({ r: '0x' + 'a'.repeat(64), s: '0x' + 'b'.repeat(64), v: 1 })` → `'0x' + 'a'.repeat(64) + 'b'.repeat(64) + '01'`

---

## recoverAddress

**Signature:** `recoverAddress(message: string, signature: { r: HexString; s: HexString; v: number }): Address`

**Synchronous:** yes (D-12)

**Dependencies:** `@noble/curves` — `secp256k1.Signature.fromCompact()` + `.recoverPublicKey()`; `hashKeccak256` for the prefix hash; `Address` constructor for output

### EIP-191 Prefix (D-15) — NORMATIVE

recoverAddress applies the EIP-191 prefix INTERNALLY before recovering, symmetric with signMessage. The caller does NOT pre-hash the message. This mirrors the signMessage contract exactly.

### Step-by-Step Algorithm

1. Apply EIP-191 prefix to `message` → `digest` (same as signMessage steps 1–5)
2. Parse `signature.r` and `signature.s` as bigint values
3. Construct `compactSig = secp256k1.Signature.fromCompact(r_hex + s_hex).addRecoveryBit(signature.v)`
4. `publicKeyBytes = compactSig.recoverPublicKey(digest)` → 65-byte uncompressed point
5. Drop the first byte (0x04 prefix) → 64-byte x||y payload
6. `addressBytes = keccak256(64-byte payload)` → 32-byte hash
7. Last 20 bytes → Ethereum address
8. Return `new Address('0x' + last20Bytes.toString('hex'))` — runs EIP-55 checksum in constructor

NORMATIVE note on uncompressed key: "Ethereum address derivation uses the UNCOMPRESSED public key (65 bytes: 0x04 || x || y). Using the 33-byte compressed key (0x02/0x03 || x) produces a wrong address. The `false` parameter in `secp256k1.getPublicKey(privateKey, false)` returns uncompressed form. After recovering the public key from a signature, verify you are using the 64-byte x||y payload (drop the 0x04 prefix byte) before hashing."

### Return

`Address` — the checksummed Ethereum address that created the signature.

### Error Behavior (D-16, D-17)

- Zod validates `message` is string, `signature.r` and `signature.s` are 0x-prefixed 66-char strings, `signature.v` is 0 or 1
- Throws `InvalidSignatureError` (code: `'INVALID_SIGNATURE'`, message: `'Signature format invalid'`) on: malformed r/s hex, v not in {0, 1}, or if the recovered public key does not correspond to a valid point on secp256k1

### Security Rationale

Signature malleability: secp256k1 signatures are malleable — for any valid (r, s), (r, n-s) is also valid. The spec does NOT mandate low-S enforcement here (that is an application-level concern for the smart-wallet bundler). Document this: "recoverAddress does not enforce low-S. For ERC-4337 validateUserOp, the bundler must enforce low-S on the user operation signature to prevent signature replay."

### Example

```typescript
import { PrivateKey, signMessage, recoverAddress } from '@thyfus-labs/crypto-utils';

const pk = new PrivateKey('a'.repeat(64));
const sig = signMessage('Hello, Ethereum', pk);
const signer = recoverAddress('Hello, Ethereum', sig);
// signer === the Ethereum address corresponding to pk
```

---

## Common Pitfalls

1. **SHA-3 vs keccak256 naming** — symptom: addresses don't match MetaMask; fix: use `keccak_256` not `sha3_256` from @noble/hashes
2. **Compressed public key in address derivation** — symptom: recovered address doesn't match sender; fix: drop 0x04 prefix byte from 65-byte uncompressed key before hashing
3. **Character count vs byte count in EIP-191 prefix** — symptom: signature verification fails for non-ASCII messages; fix: use UTF-8 byte length (byteLength) in prefix string, not character count
4. **v value range** — symptom: signature verification fails in smart contracts expecting v=27/28; fix: document that crypto-utils uses v=0/1 (modern); callers who need v=27/28 must add 27 to v before sending to legacy Ethereum APIs

## Zod Version Note

Validation examples use zod v3 API. The function behavior (what throws, what validates) is version-agnostic. If executor uses zod v4, validation schema definitions change but the external function contract remains identical.
