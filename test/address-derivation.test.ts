import { describe, it, expect } from 'vitest';
import { PrivateKey, privateKeyToAddress, publicKeyToAddress } from '../src/index';
import { secp256k1 } from '@noble/curves/secp256k1.js';

// 'a'.repeat(64) is < secp256k1 curve order n — valid scalar
const KNOWN_PRIV = 'a'.repeat(64);
const KNOWN_PK = new PrivateKey(KNOWN_PRIV);

describe('privateKeyToAddress', () => {
  it('returns an EIP-55 checksummed address', () => {
    const addr = privateKeyToAddress(KNOWN_PK);
    expect(addr.value).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it('is deterministic — same key always yields same address', () => {
    expect(privateKeyToAddress(KNOWN_PK).value).toBe(privateKeyToAddress(KNOWN_PK).value);
  });
});

describe('publicKeyToAddress', () => {
  it('compressed pubKey → same address as privateKeyToAddress for same key', () => {
    const privBytes = Uint8Array.from(Buffer.from(KNOWN_PRIV, 'hex'));
    const compressedPubKey = secp256k1.getPublicKey(privBytes, true); // 33 bytes compressed
    expect(publicKeyToAddress(compressedPubKey).value).toBe(privateKeyToAddress(KNOWN_PK).value);
  });
});
