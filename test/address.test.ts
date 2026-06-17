import { describe, it, expect } from 'vitest';
import { isAddress } from '../src/index';

describe('isAddress', () => {
  it('returns true for a valid EIP-55 checksummed address', () => {
    expect(isAddress('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toBe(true);
  });

  it('returns false for a non hex string', () => {
    expect(isAddress('0xZZZZ')).toBe(false);
  });

  it('returns false for missing 0x prefix', () => {
    expect(isAddress('5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toBe(false);
  });

  it('returns false for wrong length', () => {
    expect(isAddress('0x1234')).toBe(false);
  });

  it('returns false for all-lowercase (not EIP-55 checksummed)', () => {
    expect(isAddress('0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359')).toBe(false);
  });
});
