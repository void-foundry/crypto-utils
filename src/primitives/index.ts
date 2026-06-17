import { keccak_256 } from '@noble/hashes/sha3.js';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { HexString } from '../types/branded';
import { Address, PrivateKey, computeEip55Checksum } from '../types/branded';

export function hashKeccak256(input: string | Uint8Array): HexString {
  let bytes: Uint8Array;
  if (input instanceof Uint8Array) {
    bytes = input;
  } else if (input.startsWith('0x') || input.startsWith('0X')) {
    const hex = input.slice(2);
    bytes = Uint8Array.from(Buffer.from(hex, 'hex'));
  } else {
    bytes = new TextEncoder().encode(input);
  }
  const digest = keccak_256(bytes);
  return `0x${Buffer.from(digest).toString('hex')}` as HexString;
}

export function signMessage(
  message: string,
  privateKey: PrivateKey,
): { r: HexString; s: HexString; v: number } {
  const messageBytes = new TextEncoder().encode(message);
  const prefix = `\x19Ethereum Signed Message:\n${messageBytes.length}`;
  const prefixBytes = new TextEncoder().encode(prefix);
  const payload = new Uint8Array(prefixBytes.length + messageBytes.length);
  payload.set(prefixBytes, 0);
  payload.set(messageBytes, prefixBytes.length);
  const digest = keccak_256(payload);

  // sign with format:'recovered' → [recovery(1 byte), r(32 bytes), s(32 bytes)]
  const privKeyBytes = Uint8Array.from(Buffer.from(privateKey.unwrap(), 'hex'));
  const sigBytes = secp256k1.sign(digest, privKeyBytes, {
    lowS: true,
    format: 'recovered',
  }) as Uint8Array;
  const v = sigBytes[0]; // 0 or 1
  const r = sigBytes.slice(1, 33);
  const s = sigBytes.slice(33, 65);

  return {
    r: `0x${Buffer.from(r).toString('hex').padStart(64, '0')}` as HexString,
    s: `0x${Buffer.from(s).toString('hex').padStart(64, '0')}` as HexString,
    v,
  };
}

export function recoverAddress(
  message: string,
  signature: { r: HexString; s: HexString; v: number },
): Address {
  // Re-apply EIP-191 prefix (symmetric with signMessage)
  const messageBytes = new TextEncoder().encode(message);
  const prefix = `\x19Ethereum Signed Message:\n${messageBytes.length}`;
  const prefixBytes = new TextEncoder().encode(prefix);
  const payload = new Uint8Array(prefixBytes.length + messageBytes.length);
  payload.set(prefixBytes, 0);
  payload.set(messageBytes, prefixBytes.length);
  const digest = keccak_256(payload);

  // Reconstruct compact signature with recovery bit using recovered format:
  // [recovery(1 byte), r(32 bytes), s(32 bytes)] = 65 bytes
  const rBytes = Uint8Array.from(Buffer.from(signature.r.slice(2), 'hex'));
  const sBytes = Uint8Array.from(Buffer.from(signature.s.slice(2), 'hex'));
  const recoveredBytes = new Uint8Array(65);
  recoveredBytes[0] = signature.v;
  recoveredBytes.set(rBytes, 1);
  recoveredBytes.set(sBytes, 33);

  const sigObj = secp256k1.Signature.fromBytes(recoveredBytes, 'recovered');

  // Recover uncompressed public key (65 bytes: 0x04 || x || y)
  const pubKeyPoint = sigObj.recoverPublicKey(digest);
  const pubKeyBytes = pubKeyPoint.toBytes(false); // false = uncompressed (65 bytes)

  // Derive Ethereum address from public key
  const pubKey64 = pubKeyBytes.slice(1); // drop 0x04 prefix byte
  const addressHash = keccak_256(pubKey64); // 32 bytes
  const addressBytes = addressHash.slice(12); // last 20 bytes
  const addressHex = Buffer.from(addressBytes).toString('hex'); // 40 lowercase hex chars

  // Apply EIP-55 checksum and return Address
  const checksummed = computeEip55Checksum(addressHex);
  return new Address(checksummed);
}

export function toCompactSignature(sig: { r: HexString; s: HexString; v: number }): HexString {
  const vHex = sig.v.toString(16).padStart(2, '0');
  return `0x${sig.r.slice(2)}${sig.s.slice(2)}${vHex}` as HexString;
}
