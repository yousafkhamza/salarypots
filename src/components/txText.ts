import type { Ledger } from '../db/hooks';
import type { Transaction } from '../db/types';

export function describeTx(tx: Transaction, ledger: Ledger): string {
  const name = (id: string | null) => (id ? (ledger.potById.get(id)?.name ?? 'Deleted pot') : '—');
  if (tx.note) return tx.note;
  switch (tx.type) {
    case 'expense':
      return `Spent from ${name(tx.potId)}`;
    case 'income':
      return `Added to ${name(tx.potId)}`;
    case 'adjustment':
      return 'Balance adjustment';
    case 'transfer':
      return `${name(tx.fromPotId)} → ${name(tx.toPotId)}`;
  }
}
