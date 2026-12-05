import { describe, expect, it } from 'vitest';
import { cleanAmount } from './money';

describe('cleanAmount', () => {
  it('keeps a valid amount for the currency', () => {
    expect(cleanAmount('45.5', 'AED')).toBe('45.5');
    expect(cleanAmount('45.567', 'AED')).toBe('45.56');
    expect(cleanAmount('1,5', 'AED')).toBe('1.5');
    expect(cleanAmount('1.2.3', 'AED')).toBe('1.23');
    expect(cleanAmount('abc12', 'AED')).toBe('12');
    expect(cleanAmount('.5', 'AED')).toBe('0.5');
    expect(cleanAmount('007', 'AED')).toBe('7');
    expect(cleanAmount('0', 'AED')).toBe('0');
  });
  it('allows no decimals for zero-decimal currencies and three for KWD', () => {
    expect(cleanAmount('12.5', 'JPY')).toBe('12');
    expect(cleanAmount('1.2345', 'KWD')).toBe('1.234');
  });
});
