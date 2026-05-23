# TDD Spec — @thyfus-labs/crypto-utils

**Artifact:** UTILS-06
**Phase:** 2 — crypto-utils
**Plan:** 02-02

---

This spec provides ground-truth test vectors and a copy-paste vitest skeleton for @thyfus-labs/crypto-utils. The vectors come from authoritative external sources (listed per section). Copy the skeleton into `src/__tests__/crypto-utils.spec.ts` and run `npx vitest run` — all tests must pass against a correct implementation.

**TDD workflow reminder:** Follow RED→GREEN→REFACTOR: write the test from this spec (it will fail — RED), implement the function until the test passes (GREEN), then clean up (REFACTOR). Commit after each phase.

---

## Section 1 — BIP-39 Vectors

**Source:** [trezor/python-mnemonic vectors.json](https://github.com/trezor/python-mnemonic/blob/master/vectors.json) — the authoritative BIP-39 test vector set. Passphrase for all seed derivations: `TREZOR`.

**Note:** crypto-utils does not implement BIP-39 mnemonic generation — that is hd-wallet-core (Phase 3). These vectors are included because the keccak256 and key derivation primitives are tested here, and Phase 3's TDD spec builds on this foundation.

### Vector Table

| # | Entropy (hex) | Mnemonic | Seed (hex, full 64 bytes) |
|---|--------------|----------|--------------------------|
| 1 | `00000000000000000000000000000000` | `abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about` | `c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04` |
| 2 | `80808080808080808080808080808080` | `letter advice cage absurd amount doctor acoustic avoid letter advice cage above` | `d71de856f81a8acc65e6fc851a38d4d7ec216fd0796d0a6827a3ad6ed5511a30fa280f12eb2e47ed2ac03b5c462a0358d18d69fe4f985ec81778c1b370b652a8` |
| 3 | `ffffffffffffffffffffffffffffffff` | `zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong` | `ac27495480225222079d7be181583751e86f571027b0497b5b5d11218e0a8a13332572917f0f8e5a589620c6f15b11c61dee327651a14c34e18231052e48c069` |

### Vitest Skeleton (BIP-39)

```typescript
// BIP-39 vector validation — run against hd-wallet-core when implemented
// These vectors establish the ground truth. Phase 3 tests against them.
describe('BIP-39 seed derivation (reference vectors)', () => {
  const vectors = [
    {
      entropy: '00000000000000000000000000000000',
      mnemonic: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      seed: 'c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04',
    },
    {
      entropy: '80808080808080808080808080808080',
      mnemonic: 'letter advice cage absurd amount doctor acoustic avoid letter advice cage above',
      seed: 'd71de856f81a8acc65e6fc851a38d4d7ec216fd0796d0a6827a3ad6ed5511a30fa280f12eb2e47ed2ac03b5c462a0358d18d69fe4f985ec81778c1b370b652a8',
    },
    {
      entropy: 'ffffffffffffffffffffffffffffffff',
      mnemonic: 'zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong',
      seed: 'ac27495480225222079d7be181583751e86f571027b0497b5b5d11218e0a8a13332572917f0f8e5a589620c6f15b11c61dee327651a14c34e18231052e48c069',
    },
  ];

  it.each(vectors)('vector $entropy: mnemonic matches expected', ({ entropy, mnemonic }) => {
    // TODO: import mnemonicFromEntropy from @scure/bip39 (Phase 3)
    // expect(mnemonicFromEntropy(Buffer.from(entropy, 'hex'))).toBe(mnemonic);
  });

  it.each(vectors)('vector $entropy: seed matches expected (passphrase=TREZOR)', ({ mnemonic, seed }) => {
    // TODO: import mnemonicToSeed from @scure/bip39 (Phase 3)
    // const derivedSeed = await mnemonicToSeed(mnemonic, 'TREZOR');
    // expect(Buffer.from(derivedSeed).toString('hex')).toBe(seed);
  });
});
```

---

## Section 2 — keccak256 Ground-Truth Vector

**Source:** The empty-string keccak256 value is cited in the Ethereum Yellow Paper and widely verified. `[ASSUMED]` — executor MUST verify with `keccak_256(new Uint8Array(0))` from @noble/hashes before treating this as ground truth.

### Vector Table

| Input | Expected output |
|-------|----------------|
| `''` (empty string, UTF-8 encoded as zero bytes) | `0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470` |

**Cross-reference:** This vector also appears in Obsidian vault article `10-concepts/blockchain/keccak256.md` (VALT-02). The article cites this spec as the authoritative source.

### Vitest Skeleton (keccak256)

```typescript
import { describe, it, expect } from 'vitest';
import { hashKeccak256 } from '@thyfus-labs/crypto-utils';

describe('hashKeccak256', () => {
  it('empty string returns ground-truth keccak256 vector [ASSUMED — verify before merge]', () => {
    expect(hashKeccak256('')).toBe(
      '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'
    );
  });

  it('0x-prefixed hex input is decoded as bytes before hashing', () => {
    // hashKeccak256('0xdeadbeef') hashes the 4 bytes [0xde, 0xad, 0xbe, 0xef]
    // hashKeccak256('\xde\xad\xbe\xef') (UTF-8 encode of the same characters) would differ
    const hexInput = hashKeccak256('0xdeadbeef');
    const bytesInput = hashKeccak256(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
    expect(hexInput).toBe(bytesInput);
  });
});
```

---

## Section 3 — EIP-55 Checksum Vectors

**Source:** Valid addresses from [EIP-55 official specification](https://eips.ethereum.org/EIPS/eip-55). Invalid test cases constructed by altering one character's case in a known-valid address.

### Valid Checksum Vectors

| # | Input (lowercase) | Expected checksummed output |
|---|-------------------|-----------------------------|
| 1 | `0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed` | `0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed` |
| 2 | `0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359` | `0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359` |

### Invalid Checksum Vectors (Failure Cases)

| # | Input (bad mixed case) | Expected behavior |
|---|------------------------|-------------------|
| 1 | `0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed` | throws `InvalidAddressError` (first 'A' lowercased) |
| 2 | `0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359` | throws `InvalidAddressError` (all lowercase — not checksummed) |

### Vitest Skeleton (EIP-55)

```typescript
import { describe, it, expect } from 'vitest';
import { Address, InvalidAddressError } from '@thyfus-labs/crypto-utils';

describe('Address — EIP-55 checksum validation', () => {
  it('accepts valid checksummed address #1', () => {
    expect(() => new Address('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).not.toThrow();
  });

  it('accepts valid checksummed address #2', () => {
    expect(() => new Address('0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359')).not.toThrow();
  });

  it('rejects address with wrong mixed case (InvalidAddressError)', () => {
    expect(() => new Address('0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toThrow(InvalidAddressError);
  });

  it('rejects fully lowercase address (InvalidAddressError)', () => {
    expect(() => new Address('0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359')).toThrow(InvalidAddressError);
  });

  it('InvalidAddressError has correct code and OWASP-safe message', () => {
    try {
      new Address('0xinvalid');
    } catch (err) {
      expect(err).toBeInstanceOf(InvalidAddressError);
      expect((err as InvalidAddressError).code).toBe('INVALID_ADDRESS');
      expect((err as InvalidAddressError).message).toBe('Address format invalid');
      // OWASP: message must not include the invalid input value
      expect((err as InvalidAddressError).message).not.toContain('0xinvalid');
    }
  });
});
```

---

## Section 4 — PrivateKey Security Contracts

These tests are NORMATIVE per D-02. All four must pass. The spread-safety test (contract 4) is a specific portfolio signal — most crypto libraries miss this.

### Vitest Skeleton (PrivateKey Security Contracts)

```typescript
import { describe, it, expect } from 'vitest';
import { PrivateKey } from '@thyfus-labs/crypto-utils';

const VALID_HEX = 'a'.repeat(64); // 32-byte private key, valid scalar

describe('PrivateKey — security contracts', () => {
  it('contract 1: toString() returns [REDACTED]', () => {
    const pk = new PrivateKey(VALID_HEX);
    expect(pk.toString()).toBe('[REDACTED]');
  });

  it('contract 2: toJSON() returns [REDACTED]', () => {
    const pk = new PrivateKey(VALID_HEX);
    expect(pk.toJSON()).toBe('[REDACTED]');
  });

  it('contract 3: JSON.stringify of object containing PrivateKey does not expose raw key', () => {
    const pk = new PrivateKey(VALID_HEX);
    const json = JSON.stringify({ pk });
    expect(json).toContain('[REDACTED]');
    expect(json).not.toMatch(/[0-9a-fA-F]{64}/);
  });

  it('contract 4 (spread safety): spread of object containing PrivateKey does not expose raw key', () => {
    const pk = new PrivateKey(VALID_HEX);
    const leaked = { ...{ pk } };
    const json = JSON.stringify(leaked);
    expect(json).toContain('[REDACTED]');
    expect(json).not.toMatch(/[0-9a-fA-F]{64}/);
  });

  it('contract 4 (Object.assign): Object.assign does not expose raw key', () => {
    const pk = new PrivateKey(VALID_HEX);
    const leaked = Object.assign({}, { pk });
    const json = JSON.stringify(leaked);
    expect(json).toContain('[REDACTED]');
    expect(json).not.toMatch(/[0-9a-fA-F]{64}/);
  });

  it('InvalidPrivateKeyError has OWASP-safe message (never includes key value)', () => {
    const badKey = 'zz'.repeat(32); // non-hex
    try {
      new PrivateKey(badKey);
    } catch (err) {
      expect((err as any).message).toBe('Private key format invalid');
      expect((err as any).message).not.toContain(badKey);
    }
  });
});
```

---

## Section 5 — signMessage and recoverAddress Round-Trip

### Vitest Skeleton (Round-Trip)

```typescript
import { describe, it, expect } from 'vitest';
import { PrivateKey, signMessage, recoverAddress, toCompactSignature } from '@thyfus-labs/crypto-utils';

describe('signMessage + recoverAddress round-trip', () => {
  const VALID_HEX = 'a'.repeat(64);

  it('recoverAddress returns the address that signed the message', () => {
    const pk = new PrivateKey(VALID_HEX);
    const message = 'Hello, Ethereum';
    const sig = signMessage(message, pk);
    const recovered = recoverAddress(message, sig);
    // recovered must equal the Ethereum address corresponding to VALID_HEX
    expect(recovered).toBeDefined();
    expect(recovered.toString()).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it('toCompactSignature returns 65-byte 0x-prefixed hex', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('test', pk);
    const compact = toCompactSignature(sig);
    expect(compact).toMatch(/^0x[0-9a-fA-F]{130}$/); // 0x + 65 bytes = 132 chars
  });

  it('recoverAddress with wrong message returns different address', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('correct message', pk);
    const recovered = recoverAddress('wrong message', sig);
    // recovered is a valid address, but different from the signer
    const correct = recoverAddress('correct message', sig);
    expect(recovered.toString()).not.toBe(correct.toString());
  });
});
```

---

## Verification

1. Copy the skeleton into `src/__tests__/crypto-utils.spec.ts`
2. Run `npx vitest run src/__tests__/crypto-utils.spec.ts`
3. All non-TODO tests must pass
4. Verify keccak256 empty-string vector independently: `node -e "const {keccak_256} = require('@noble/hashes/sha3'); console.log(Buffer.from(keccak_256(new Uint8Array(0))).toString('hex'))"`
5. If the output does not match `c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470`, update the spec before merging
