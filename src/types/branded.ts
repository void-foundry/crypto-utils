import { keccak_256 } from '@noble/hashes/sha3.js';
import { secp256k1 } from '@noble/curves/secp256k1.js';

export class InvalidAddressError extends Error {
  readonly code = 'INVALID_ADDRESS' as const;
  constructor() {
    super('Address format invalid');
    Object.setPrototypeOf(this, InvalidAddressError.prototype);
  }
}

export class InvalidSignatureError extends Error {
  readonly code = 'INVALID_SIGNATURE' as const;
  constructor() {
    super('Signature format invalid');
    Object.setPrototypeOf(this, InvalidSignatureError.prototype);
  }
}

export class InvalidPrivateKeyError extends Error {
  readonly code = 'INVALID_PRIVATE_KEY' as const;
  constructor() {
    super('Private key format invalid');
    Object.setPrototypeOf(this, InvalidPrivateKeyError.prototype);
  }
}

export type HexString = `0x${string}`;
export type ChainId = number & { readonly __brand: 'ChainId' };
export type TxStatus = 'pending' | 'confirmed' | 'failed';

export function computeEip55Checksum(address40: string): string {
  const hashBytes = keccak_256(new TextEncoder().encode(address40));
  const hashHex = Buffer.from(hashBytes).toString('hex');
  let result = '0x';
  for (let i = 0; i < 40; i++) {
    result += parseInt(hashHex[i], 16) >= 8 ? address40[i].toUpperCase() : address40[i];
  }
  return result;
}

export function isAddress(value: string): boolean {
  if (typeof value !== 'string') return false;
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) return false;
  const lower = value.slice(2).toLowerCase();
  return computeEip55Checksum(lower) === value;
}

export class Address {
  constructor(public readonly value: string) {
    if (!isAddress(value)) throw new InvalidAddressError();
  }
  toString(): string {
    return this.value;
  }
}

const PRIVATE_KEY_REGEX = /^[0-9a-fA-F]{64}$/;

export class PrivateKey {
  private readonly raw: string; // 64 lowercase hex chars, no 0x prefix

  constructor(key: string) {
    if (!PRIVATE_KEY_REGEX.test(key)) throw new InvalidPrivateKeyError();
    const keyBytes = Uint8Array.from(Buffer.from(key, 'hex'));
    if (!secp256k1.utils.isValidSecretKey(keyBytes)) throw new InvalidPrivateKeyError();
    this.raw = key.toLowerCase();
  }

  unwrap(): string {
    return this.raw;
  }

  toString(): string {
    return '[REDACTED]';
  }

  toJSON(): string {
    return '[REDACTED]';
  }
}
