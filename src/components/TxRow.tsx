import { Link } from 'react-router-dom';
import type { Ledger } from '../db/hooks';
import type { Transaction } from '../db/types';
import { formatDate } from '../lib/dates';
import { formatMoney } from '../lib/money';
import { describeTx } from './txText';
import { Icon, type IconName } from './ui/Icon';

const ICON: Record<Transaction['type'], IconName> = {
  expense: 'wallet',
  income: 'salary',
  adjustment: 'scale',
  transfer: 'transfer',
};

/** Signed amount from the point of view of `potId` (or of the whole ledger when omitted). */
function signedAmount(tx: Transaction, ledger: Ledger, potId?: string): { minor: number; currency: string; extra?: string } {
  switch (tx.type) {
    case 'expense':
      return { minor: -tx.amount, currency: ledger.currencyOfPot(tx.potId) };
    case 'income':
    case 'adjustment':
      return { minor: tx.amount, currency: ledger.currencyOfPot(tx.potId) };
    case 'transfer': {
      const fromCur = ledger.currencyOfPot(tx.fromPotId);
      const toCur = ledger.currencyOfPot(tx.toPotId);
      if (potId === tx.toPotId) return { minor: tx.toAmount ?? tx.amount, currency: toCur };
      if (potId === tx.fromPotId) return { minor: -tx.amount, currency: fromCur };
      return {
        minor: tx.amount,
        currency: fromCur,
        extra: fromCur !== toCur && tx.toAmount ? `→ ${formatMoney(tx.toAmount, toCur)}` : undefined,
      };
    }
  }
}

export function TxRow({ tx, ledger, potId }: { tx: Transaction; ledger: Ledger; potId?: string }) {
  const { minor, currency, extra } = signedAmount(tx, ledger, potId);
  const neutral = tx.type === 'transfer' && !potId;
  const multi = ledger.accounts.length > 1;
  const bank = (id: string | null) => ledger.accountById.get(ledger.potById.get(id ?? '')?.accountId ?? '')?.name;
  let where: string | null = null;
  if (tx.type === 'transfer') {
    const a = bank(tx.fromPotId);
    const b = bank(tx.toPotId);
    if (multi && a && b && a !== b) where = `${a} → ${b}`;
  } else if (tx.potId && tx.potId !== potId) {
    where = tx.note ? ledger.potLabel(tx.potId) : multi ? (bank(tx.potId) ?? null) : null;
  }
  return (
    <Link to={`/tx/${tx.id}`} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 hover:bg-surface">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-ink-soft ring-1 ring-line/70">
        <Icon name={ICON[tx.type]} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] text-ink">{describeTx(tx, ledger)}</p>
        <p className="truncate text-[12px] text-ink-muted">
          {formatDate(tx.date)}
          {where ? ` · ${where}` : ''}
          {tx.source === 'recurring' ? ' · recurring' : ''}
        </p>
      </div>
      <div className="text-right">
        <p className={`text-[15px] font-semibold tabular ${neutral ? 'text-ink' : minor < 0 ? 'text-ink' : 'text-brand-800'}`}>
          {formatMoney(minor, currency, { signed: !neutral })}
        </p>
        {extra && <p className="text-[12px] tabular text-ink-muted">{extra}</p>}
      </div>
    </Link>
  );
}
