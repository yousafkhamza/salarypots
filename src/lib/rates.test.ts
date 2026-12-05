import { describe, expect, it } from 'vitest';
import type { Transaction } from '../db/types';
import { latestRate } from './rates';

const cur = (id: string | null) => (id?.startsWith('in') ? 'INR' : 'AED');
const tx = (date: string, rate: number): Transaction => ({
  id: date, type: 'transfer', date, createdAt: 0, amount: 100000, potId: null, fromPotId: 'ae', toPotId: 'in',
  toAmount: Math.round(100000 * rate), rate, note: '', source: 'manual', batchId: null, recurringId: null,
});

describe('latestRate', () => {
  it('uses typed rates when there are no transfers, both directions', () => {
    const manual = { 'AED>INR': { rate: 22.5, date: '2026-12-01' } };
    expect(latestRate([], cur, 'AED', 'INR', manual)).toBe(22.5);
    expect(latestRate([], cur, 'INR', 'AED', manual)).toBeCloseTo(1 / 22.5);
    expect(latestRate([], cur, 'AED', 'INR')).toBeNull();
  });
  it('prefers the newest, and a transfer on the same day', () => {
    const manual = { 'AED>INR': { rate: 22.5, date: '2026-12-01' } };
    expect(latestRate([tx('2026-11-01', 22)], cur, 'AED', 'INR', manual)).toBe(22.5);
    expect(latestRate([tx('2026-12-01', 22.9)], cur, 'AED', 'INR', manual)).toBe(22.9);
  });
});
