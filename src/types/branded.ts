export class InvalidAddressError extends Error {}
export class InvalidSignatureError extends Error {}
export class InvalidPrivateKeyError extends Error {}

export type HexString = `0x${string}`;
export type ChainId = number & { readonly __brand: 'ChainId' };
export type TxStatus = 'pending' | 'confirmed' | 'failed';

const ADDRESS_REGEX = /^0x[0-9a-fA-F]{40}$/;

export function isAddress(value: string): boolean {
  return typeof value === 'string' && ADDRESS_REGEX.test(value);
}

export class Address {
  constructor(public readonly value: string) {
    if (!isAddress(value)) throw new InvalidAddressError(`Invalid Ethereum address: ${value}`);
  }
  toString(): string {
    return this.value;
  }
}

export class PrivateKey {
  constructor(private readonly raw: HexString) {}
  unwrap(): HexString {
    return this.raw;
  }
  toString(): string {
    return '[REDACTED]';
  }
  toJSON(): string {
    return '[REDACTED]';
  }
}
