import { describe, it, expect } from 'vitest';
import { isAddress } from '../src/index';

describe('isAddress', () => {
  it('returns true for a valid 20-byte hex address', () => {
    expect(isAddress('0x52908400098527886E0F7030069857D2E4169EE7')).toBe(true);
  });

  it('returns false for a non hex string', () => {
    expect(isAddress('0xZZZZ')).toBe(false);
  });

  it('returns false for missing 0x prefix', () => {
    expect(isAddress('52908400098527886E0F7030069857D2E4169EE7')).toBe(false);
  });

  it('returns false for wrong length', () => {
    expect(isAddress('0x1234')).toBe(false);
  });
});
