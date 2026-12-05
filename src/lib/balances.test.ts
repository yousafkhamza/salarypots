import { describe, expect, it } from 'vitest';
import type { Transaction } from '../db/types';
import { balanceAsOf, computeBalances } from './balances';

const tx = (t: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36),
  type: 'expense',
  date: '2026-03-01',
  createdAt: 0,
  amount: 0,
  potId: null,
  fromPotId: null,
  toPotId: null,
  toAmount: null,
  rate: null,
  note: '',
  source: 'manual',
  batchId: null,
  recurringId: null,
  ...t,
});

describe('balances', () => {
  it('combines income, expenses, adjustments and transfers', () => {
    const b = computeBalances([
      tx({ type: 'income', potId: 'daily', amount: 10000 }),
      tx({ type: 'expense', potId: 'daily', amount: 2500 }),
      tx({ type: 'adjustment', potId: 'daily', amount: -500 }),
      tx({ type: 'transfer', fromPotId: 'daily', toPotId: 'home', amount: 4000, toAmount: 91000, rate: 22.75 }),
      tx({ type: 'transfer', fromPotId: 'daily', toPotId: 'vac', amount: 1000, toAmount: null }),
    ]);
    expect(b.get('daily')).toBe(2000);
    expect(b.get('home')).toBe(91000);
    expect(b.get('vac')).toBe(1000);
  });

  it('computes balance as of a date', () => {
    const list = [
      tx({ type: 'income', potId: 'p', amount: 100, date: '2026-03-01' }),
      tx({ type: 'income', potId: 'p', amount: 50, date: '2026-03-31' }),
      tx({ type: 'expense', potId: 'p', amount: 30, date: '2026-04-01' }),
    ];
    expect(balanceAsOf(list, 'p', '2026-03-31')).toBe(150);
    expect(balanceAsOf(list, 'p', '2026-04-01')).toBe(120);
  });
});
