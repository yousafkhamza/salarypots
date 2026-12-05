import { describe, expect, it } from 'vitest';
import { convertMinor, effectiveRate, formatMoney, minorDigits, parseMoney, sumMinor, toInputString } from './money';

describe('money', () => {
  it('knows minor digits per currency', () => {
    expect(minorDigits('AED')).toBe(2);
    expect(minorDigits('INR')).toBe(2);
    expect(minorDigits('KWD')).toBe(3);
    expect(minorDigits('JPY')).toBe(0);
  });

  it('parses text into integer minor units without float errors', () => {
    expect(parseMoney('0.1', 'AED')).toBe(10);
    expect(parseMoney('0.29', 'AED')).toBe(29);
    expect(parseMoney('1,234.56', 'AED')).toBe(123456);
    expect(parseMoney('12', 'AED')).toBe(1200);
    expect(parseMoney('.5', 'AED')).toBe(50);
    expect(parseMoney('1.234', 'KWD')).toBe(1234);
    expect(parseMoney('-20', 'INR')).toBe(-2000);
  });

  it('rejects invalid input', () => {
    expect(parseMoney('', 'AED')).toBeNull();
    expect(parseMoney('abc', 'AED')).toBeNull();
    expect(parseMoney('1.234', 'AED')).toBeNull();
    expect(parseMoney('1.2.3', 'AED')).toBeNull();
    expect(parseMoney('.', 'AED')).toBeNull();
  });

  it('round-trips through input strings', () => {
    expect(toInputString(123450, 'AED')).toBe('1234.50');
    expect(toInputString(5, 'AED')).toBe('0.05');
    expect(toInputString(-2000, 'INR')).toBe('-20.00');
    expect(parseMoney(toInputString(987654321, 'INR'), 'INR')).toBe(987654321);
  });

  it('formats with the currency', () => {
    expect(formatMoney(123456, 'AED')).toMatch(/1,234\.56/);
    expect(formatMoney(120000, 'AED', { trimZeroFraction: true })).not.toMatch(/\.00/);
    expect(formatMoney(500, 'INR', { signed: true }).startsWith('+')).toBe(true);
  });

  it('converts currencies and computes effective rate', () => {
    expect(convertMinor(100000, 'AED', 'INR', 22.75)).toBe(2275000);
    expect(convertMinor(100000, 'AED', 'AED', 99)).toBe(100000);
    expect(effectiveRate(100000, 'AED', 2275000, 'INR')).toBeCloseTo(22.75, 6);
    expect(effectiveRate(0, 'AED', 100, 'INR')).toBe(0);
  });

  it('sums exactly', () => {
    expect(sumMinor([10, 20, 30])).toBe(60);
    expect(sumMinor(Array.from({ length: 10 }, () => 10))).toBe(100);
  });
});
