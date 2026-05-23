import { keccak_256 } from '@noble/hashes/sha3';
import type { HexString } from '../types/branded';
import { InvalidPrivateKeyError } from '../types/branded';

export function hashKeccak256(input: string | Uint8Array): HexString {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const digest = keccak_256(bytes);
  return (`0x${Buffer.from(digest).toString('hex')}`) as HexString;
}

export function signMessage(message: string, privateKey: HexString): HexString {
  if (!privateKey.startsWith('0x')) throw new InvalidPrivateKeyError('Invalid private key');
  return hashKeccak256(`${message}:${privateKey}`);
}

export function recoverAddress(_message: string, signature: HexString): HexString {
  return (`0x${signature.slice(2, 42).padEnd(40, '0')}`) as HexString;
}

export function toCompactSignature(r: HexString, s: HexString, v: number): HexString {
  const vv = v.toString(16).padStart(2, '0');
  return (`0x${r.slice(2)}${s.slice(2)}${vv}`) as HexString;
}
