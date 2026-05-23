export class InvalidAddressError extends Error {}
export class InvalidSignatureError extends Error {}
export class InvalidPrivateKeyError extends Error {}

export type HexString = `0x${string}`;
export type ChainId = number & { readonly __brand: 'ChainId' };
export type TxStatus = 'pending' | 'confirmed' | 'failed';

export class Address {
  constructor(public readonly value: string) {
    if (!value.startsWith('0x')) throw new InvalidAddressError('Address must be 0x prefixed');
  }
  toString(): string { return this.value; }
}

export class PrivateKey {
  constructor(private readonly raw: HexString) {}
  unwrap(): HexString { return this.raw; }
  toString(): string { return '[REDACTED]'; }
  toJSON(): string { return '[REDACTED]'; }
}
