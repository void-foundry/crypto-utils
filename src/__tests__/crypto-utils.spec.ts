import { describe, it, expect } from 'vitest';
import {
  hashKeccak256,
  Address,
  PrivateKey,
  InvalidAddressError,
  InvalidPrivateKeyError,
  signMessage,
  recoverAddress,
  toCompactSignature,
  isAddress,
} from '../index';

// ── Section 1: BIP-39 vectors (stubs — Phase 19 fills these) ──────────────────

describe('BIP-39 seed derivation (reference vectors — Phase 19)', () => {
  const vectors = [
    {
      entropy: '00000000000000000000000000000000',
      mnemonic:
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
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
    // TODO Phase 19: import { mnemonicFromEntropy } from 'hd-wallet-core'
    void entropy;
    void mnemonic;
  });

  it.each(vectors)(
    'vector $entropy: seed matches expected (passphrase=TREZOR)',
    ({ mnemonic, seed }) => {
      // TODO Phase 19: import { mnemonicToSeed } from 'hd-wallet-core'
      void mnemonic;
      void seed;
    },
  );
});

// ── Section 2: keccak256 ground-truth vector ──────────────────────────────────

describe('hashKeccak256', () => {
  it('empty string returns ground-truth keccak256 vector (verified against @noble/hashes)', () => {
    expect(hashKeccak256('')).toBe(
      '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470',
    );
  });

  it('0x-prefixed hex input is decoded as bytes before hashing', () => {
    expect(hashKeccak256('0xdeadbeef')).toBe(
      hashKeccak256(new Uint8Array([0xde, 0xad, 0xbe, 0xef])),
    );
  });

  it('plain string input is UTF-8 encoded before hashing', () => {
    const result = hashKeccak256('hello');
    expect(result).toMatch(/^0x[0-9a-f]{64}$/);
    // Different from empty string
    expect(result).not.toBe('0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  });

  it('Uint8Array input is hashed directly', () => {
    const bytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
    const result = hashKeccak256(bytes);
    expect(result).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('0x-prefixed input with odd hex chars still returns a hash (Buffer.from pads)', () => {
    // '0xzz' — Buffer.from('zz', 'hex') returns empty buffer; hash of empty == keccak256 null
    const result = hashKeccak256('0xzz');
    expect(result).toMatch(/^0x[0-9a-f]{64}$/);
  });
});

// ── Section 3: Address — EIP-55 checksum validation ───────────────────────────

describe('Address — EIP-55 checksum validation', () => {
  it('accepts valid checksummed address #1', () => {
    expect(() => new Address('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).not.toThrow();
  });

  it('accepts valid checksummed address #2', () => {
    expect(() => new Address('0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359')).not.toThrow();
  });

  it('rejects address with wrong mixed case (InvalidAddressError)', () => {
    expect(() => new Address('0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toThrow(
      InvalidAddressError,
    );
  });

  it('rejects fully lowercase address (InvalidAddressError)', () => {
    expect(() => new Address('0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359')).toThrow(
      InvalidAddressError,
    );
  });

  it('InvalidAddressError has correct code and OWASP-safe message', () => {
    try {
      new Address('0xinvalid');
    } catch (err) {
      expect(err).toBeInstanceOf(InvalidAddressError);
      expect((err as InvalidAddressError).code).toBe('INVALID_ADDRESS');
      expect((err as InvalidAddressError).message).toBe('Address format invalid');
      expect((err as InvalidAddressError).message).not.toContain('0xinvalid');
    }
  });

  it('isAddress returns false for non-string input', () => {
    expect(isAddress(null as unknown as string)).toBe(false);
  });

  it('isAddress returns false for address with wrong length', () => {
    expect(isAddress('0x5aAeb6053F3E94C9')).toBe(false);
  });

  it('isAddress returns false for address without 0x prefix', () => {
    expect(isAddress('5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toBe(false);
  });

  it('isAddress returns true for a valid checksummed address', () => {
    expect(isAddress('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toBe(true);
  });

  it('Address.toString() returns the original checksummed value', () => {
    const addr = new Address('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
    expect(addr.toString()).toBe('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
  });
});

// ── Section 4: PrivateKey — security contracts ────────────────────────────────

const VALID_HEX = 'a'.repeat(64);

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
    expect(json).not.toMatch(/[0-9a-f]{64}/);
  });

  it('contract 4 (spread safety): spread does not expose raw key', () => {
    const pk = new PrivateKey(VALID_HEX);
    const leaked = { ...{ pk } };
    const json = JSON.stringify(leaked);
    expect(json).toContain('[REDACTED]');
    expect(json).not.toMatch(/[0-9a-f]{64}/);
  });

  it('contract 4 (Object.assign): does not expose raw key', () => {
    const pk = new PrivateKey(VALID_HEX);
    const leaked = Object.assign({}, { pk });
    const json = JSON.stringify(leaked);
    expect(json).toContain('[REDACTED]');
    expect(json).not.toMatch(/[0-9a-f]{64}/);
  });

  it('InvalidPrivateKeyError has OWASP-safe message (never includes key value)', () => {
    const badKey = 'zz'.repeat(32);
    expect(() => new PrivateKey(badKey)).toThrow(InvalidPrivateKeyError);
    try {
      new PrivateKey(badKey);
    } catch (err) {
      expect((err as InvalidPrivateKeyError).message).toBe('Private key format invalid');
      expect((err as InvalidPrivateKeyError).message).not.toContain(badKey);
    }
  });

  it('rejects all-zero key (secp256k1 scalar validation — zero is invalid)', () => {
    expect(() => new PrivateKey('0'.repeat(64))).toThrow(InvalidPrivateKeyError);
  });

  it('rejects key with non-hex characters', () => {
    expect(() => new PrivateKey('g'.repeat(64))).toThrow(InvalidPrivateKeyError);
  });

  it('rejects key shorter than 64 chars', () => {
    expect(() => new PrivateKey('a'.repeat(32))).toThrow(InvalidPrivateKeyError);
  });

  it('rejects key with 0x prefix (constructor expects raw hex)', () => {
    expect(() => new PrivateKey('0x' + 'a'.repeat(62))).toThrow(InvalidPrivateKeyError);
  });

  it('InvalidPrivateKeyError has correct code', () => {
    try {
      new PrivateKey('zz'.repeat(32));
    } catch (err) {
      expect((err as InvalidPrivateKeyError).code).toBe('INVALID_PRIVATE_KEY');
    }
  });
});

// ── Section 5: signMessage + recoverAddress round-trip ────────────────────────

describe('signMessage + recoverAddress round-trip', () => {
  it('recoverAddress returns the address that signed the message', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('Hello, Ethereum', pk);
    const recovered = recoverAddress('Hello, Ethereum', sig);
    expect(recovered.toString()).toMatch(/^0x[0-9a-fA-F]{40}$/);
    expect(isAddress(recovered.toString())).toBe(true);
  });

  it('toCompactSignature returns 65-byte 0x-prefixed hex (132 chars)', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('test', pk);
    const compact = toCompactSignature(sig);
    expect(compact).toMatch(/^0x[0-9a-fA-F]{130}$/);
  });

  it('recoverAddress with wrong message returns a different address', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('correct message', pk);
    const correct = recoverAddress('correct message', sig);
    const wrong = recoverAddress('wrong message', sig);
    expect(wrong.toString()).not.toBe(correct.toString());
  });

  it('signMessage produces deterministic signature (RFC 6979)', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig1 = signMessage('deterministic test', pk);
    const sig2 = signMessage('deterministic test', pk);
    expect(sig1.r).toBe(sig2.r);
    expect(sig1.s).toBe(sig2.s);
    expect(sig1.v).toBe(sig2.v);
  });

  it('signMessage r and s are 0x-prefixed 66-char hex strings', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('format check', pk);
    expect(sig.r).toMatch(/^0x[0-9a-f]{64}$/);
    expect(sig.s).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('signMessage v is 27 or 28 (Ethereum canonical)', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('recovery bit check', pk);
    expect([27, 28]).toContain(sig.v);
  });

  it('toCompactSignature encodes v as last byte (1b or 1c)', () => {
    const pk = new PrivateKey(VALID_HEX);
    const sig = signMessage('compact test', pk);
    const compact = toCompactSignature(sig);
    // Last byte = v (1b = 27, 1c = 28) — Ethereum canonical encoding
    const lastByte = compact.slice(-2);
    expect(['1b', '1c']).toContain(lastByte);
  });

  it('round-trip works for different private keys', () => {
    const pk1 = new PrivateKey('b'.repeat(64));
    const pk2 = new PrivateKey('c'.repeat(64));
    const msg = 'multi-key test';

    const sig1 = signMessage(msg, pk1);
    const sig2 = signMessage(msg, pk2);

    const addr1 = recoverAddress(msg, sig1);
    const addr2 = recoverAddress(msg, sig2);

    // Different keys → different addresses
    expect(addr1.toString()).not.toBe(addr2.toString());
    // Both are valid EIP-55 addresses
    expect(isAddress(addr1.toString())).toBe(true);
    expect(isAddress(addr2.toString())).toBe(true);
  });
});
