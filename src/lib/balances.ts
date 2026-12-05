import type { Transaction } from '../db/types';

/** Pot balances in each pot's own currency (minor units). */
export function computeBalances(transactions: Transaction[]): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (potId: string | null, delta: number) => {
    if (!potId) return;
    balances.set(potId, (balances.get(potId) ?? 0) + delta);
  };
  for (const tx of transactions) {
    switch (tx.type) {
      case 'expense':
        add(tx.potId, -tx.amount);
        break;
      case 'income':
      case 'adjustment':
        add(tx.potId, tx.amount);
        break;
      case 'transfer':
        add(tx.fromPotId, -tx.amount);
        add(tx.toPotId, tx.toAmount ?? tx.amount);
        break;
    }
  }
  return balances;
}

/** Balance of a pot as of a given date (inclusive). */
export function balanceAsOf(transactions: Transaction[], potId: string, date: string): number {
  return computeBalances(transactions.filter((t) => t.date <= date)).get(potId) ?? 0;
}
