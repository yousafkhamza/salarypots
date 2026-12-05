import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toast-context';
import { db } from '../../db/db';
import type { Ledger } from '../../db/hooks';
import type { PendingItem, Recurring } from '../../db/types';
import { formatDate } from '../../lib/dates';
import { formatMoney, parseMoney, toInputString } from '../../lib/money';
import { confirmPending, markPending } from './engine';

export function PendingCards({ ledger }: { ledger: Ledger }) {
  const items = useLiveQuery(async () => {
    const pending = await db.pending.where('status').equals('pending').sortBy('dueDate');
    const recs = await db.recurring.bulkGet(pending.map((p) => p.recurringId));
    return pending.map((p, i) => ({ item: p, rec: recs[i] })).filter((x): x is { item: PendingItem; rec: Recurring } => !!x.rec);
  }, []);
  if (!items || items.length === 0) return null;
  return (
    <section aria-label="Waiting for you">
      <SectionTitle>Waiting for you</SectionTitle>
      <div className="space-y-2">
        {items.map(({ item, rec }) => (
          <PendingCard key={item.id} item={item} rec={rec} ledger={ledger} />
        ))}
      </div>
    </section>
  );
}

function PendingCard({ item, rec, ledger }: { item: PendingItem; rec: Recurring; ledger: Ledger }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const fromCurrency = ledger.currencyOfPot(rec.kind === 'transfer' ? rec.fromPotId : rec.potId);
  const toCurrency = ledger.currencyOfPot(rec.toPotId);
  const cross = rec.kind === 'transfer' && fromCurrency !== toCurrency;
  const [amountText, setAmountText] = useState(toInputString(rec.amount, fromCurrency));
  const [toText, setToText] = useState(rec.toAmount ? toInputString(rec.toAmount, toCurrency) : '');
  const isSalary = rec.kind === 'salary';
  const amount = parseMoney(amountText, fromCurrency);
  const toAmount = cross ? parseMoney(toText, toCurrency) : null;

  const detail =
    rec.kind === 'transfer'
      ? `${ledger.potLabel(rec.fromPotId)} → ${ledger.potLabel(rec.toPotId)}`
      : rec.kind === 'expense' || rec.kind === 'income'
        ? ledger.potLabel(rec.potId)
        : 'Split into your pots';

  const confirm = async () => {
    if (isSalary) {
      navigate(`/salary?pending=${item.id}`);
      return;
    }
    if (amount === null || amount <= 0 || (cross && (toAmount === null || toAmount <= 0))) {
      setEditing(true);
      return;
    }
    const ok = await confirmPending(item.id, { amount, toAmount });
    toast(ok ? { message: `${rec.title} added`, tone: 'success' } : { message: 'That item’s pot no longer exists.', tone: 'error' });
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <Icon name={isSalary ? 'salary' : rec.kind === 'transfer' ? 'transfer' : 'repeat'} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{rec.title}</p>
          <p className="truncate text-[13px] text-ink-muted">
            {detail} · due {formatDate(item.dueDate)}
          </p>
        </div>
        {!isSalary && (
          <p className="text-right font-semibold tabular text-ink">
            {formatMoney(rec.amount, fromCurrency)}
            {cross && rec.toAmount ? <span className="block text-[12px] font-normal text-ink-muted">≈ {formatMoney(rec.toAmount, toCurrency)}</span> : null}
          </p>
        )}
      </div>
      {editing && !isSalary && (
        <div className="mt-3 grid gap-3">
          <TextField label={cross ? `Amount sent (${fromCurrency})` : 'Amount'} inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} suffix={fromCurrency} />
          {cross && <TextField label={`Amount received (${toCurrency})`} inputMode="decimal" value={toText} onChange={(e) => setToText(e.target.value)} suffix={toCurrency} />}
        </div>
      )}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button size="sm" variant="ghost" onClick={async () => {
          await markPending(item.id, 'skipped');
          toast({ message: `Skipped ${rec.title} for this month` });
        }}>
          Skip
        </Button>
        <Button size="sm" variant="secondary" onClick={() => (isSalary ? navigate(`/salary?pending=${item.id}`) : setEditing((v) => !v))}>
          Edit
        </Button>
        <Button size="sm" onClick={() => void confirm()}>
          Confirm
        </Button>
      </div>
    </Card>
  );
}
