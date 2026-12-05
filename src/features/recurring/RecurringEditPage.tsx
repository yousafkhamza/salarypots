import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { useConfirm } from '../../components/ui/confirm-context';
import { SelectField, TextField } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/PageHeader';
import { Segmented } from '../../components/ui/Segmented';
import { useToast } from '../../components/ui/toast-context';
import { db, newId } from '../../db/db';
import { useLedger, type Ledger } from '../../db/hooks';
import type { Recurring, RecurringKind, RecurringMode } from '../../db/types';
import { ordinal, todayISO } from '../../lib/dates';
import { parseMoney, toInputString } from '../../lib/money';
import { generateDueRecurring } from './engine';

export default function RecurringEditPage() {
  const { id } = useParams();
  const ledger = useLedger();
  const existing = useLiveQuery(async () => (id ? ((await db.recurring.get(id)) ?? null) : null), [id]);
  if (!ledger || existing === undefined) return null;
  if (id && !existing) return <PageHeader title="Not found" close />;
  return <RecurringForm key={id ?? 'new'} ledger={ledger} existing={existing ?? undefined} />;
}

function RecurringForm({ ledger, existing }: { ledger: Ledger; existing?: Recurring }) {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const firstPot = ledger.pots[0]?.id ?? '';
  const [kind, setKind] = useState<RecurringKind>(existing?.kind ?? 'expense');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [potId, setPotId] = useState(existing?.potId ?? ledger.pots.find((p) => p.kind === 'bills')?.id ?? firstPot);
  const [fromPotId, setFromPotId] = useState(existing?.fromPotId ?? firstPot);
  const [toPotId, setToPotId] = useState(existing?.toPotId ?? ledger.pots.find((p) => p.id !== firstPot)?.id ?? '');
  const single = kind === 'expense' || kind === 'income';
  const fromCurrency = ledger.currencyOfPot(kind === 'transfer' ? fromPotId : potId);
  const toCurrency = ledger.currencyOfPot(toPotId);
  const cross = kind === 'transfer' && fromCurrency !== toCurrency;
  const [amountText, setAmountText] = useState(existing && existing.amount ? toInputString(existing.amount, fromCurrency) : '');
  const [toText, setToText] = useState(existing?.toAmount ? toInputString(existing.toAmount, toCurrency) : '');
  const [day, setDay] = useState(existing?.dayOfMonth ?? (kind === 'salary' ? (ledger.settings?.payday ?? 1) : 1));
  const [mode, setMode] = useState<RecurringMode>(existing?.mode ?? 'auto');
  const [active, setActive] = useState(existing ? existing.active === 1 : true);

  const amount = parseMoney(amountText, fromCurrency);
  const toAmount = cross ? parseMoney(toText, toCurrency) : null;
  const valid =
    title.trim().length > 0 &&
    (kind === 'salary' ||
      (amount !== null && amount > 0 && (single ? !!potId : !!fromPotId && !!toPotId && fromPotId !== toPotId) && (!cross || (toAmount !== null && toAmount > 0))));

  const save = async () => {
    const record: Recurring = {
      id: existing?.id ?? newId(),
      kind,
      title: title.trim(),
      amount: kind === 'salary' ? 0 : (amount ?? 0),
      potId: single ? potId : null,
      fromPotId: kind === 'transfer' ? fromPotId : null,
      toPotId: kind === 'transfer' ? toPotId : null,
      toAmount: cross ? toAmount : null,
      dayOfMonth: day,
      mode: kind === 'salary' ? 'ask' : mode,
      startDate: existing?.startDate ?? todayISO(),
      lastPeriod: existing?.lastPeriod ?? null,
      active: active ? 1 : 0,
      createdAt: existing?.createdAt ?? Date.now(),
    };
    await db.recurring.put(record);
    await generateDueRecurring(todayISO());
    navigate('/settings/recurring', { replace: true });
    toast({ message: existing ? 'Recurring item updated' : 'Recurring item added', tone: 'success' });
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({ title: `Delete “${existing.title}”?`, body: 'Entries it already added stay in your history.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    await db.transaction('rw', db.recurring, db.pending, async () => {
      await db.recurring.delete(existing.id);
      await db.pending.where('recurringId').equals(existing.id).filter((p) => p.status === 'pending').delete();
    });
    navigate('/settings/recurring', { replace: true });
  };

  const potOptions = ledger.accounts.map((acc) => (
    <optgroup key={acc.id} label={`${acc.name} · ${acc.currency}`}>
      {ledger.pots
        .filter((p) => p.accountId === acc.id)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {acc.name} · {p.name}
          </option>
        ))}
    </optgroup>
  ));

  return (
    <>
      <PageHeader title={existing ? 'Edit recurring' : 'New recurring'} close />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void save();
        }}
      >
        <Segmented
          label="Type"
          value={kind}
          onChange={(k) => {
            setKind(k);
            if (k === 'salary') {
              setDay(ledger.settings?.payday ?? 1);
              if (!title) setTitle('Salary');
            }
          }}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Money in' },
            { value: 'transfer', label: 'Transfer' },
            { value: 'salary', label: 'Salary' },
          ]}
        />
        <TextField label="Name" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'transfer' ? 'e.g. Send home, Fund SBI' : kind === 'income' ? 'e.g. Rent received, side income' : 'e.g. Rent, Netflix, EMI'} />

        {single && (
          <SelectField label={kind === 'income' ? 'Goes into (bank · pot)' : 'Paid from (bank · pot)'} value={potId} onChange={(e) => setPotId(e.target.value)}>
            {potOptions}
          </SelectField>
        )}
        {kind === 'transfer' && (
          <div className="grid gap-3">
            <SelectField label="From (bank · pot)" value={fromPotId} onChange={(e) => setFromPotId(e.target.value)}>
              {potOptions}
            </SelectField>
            <SelectField label="To (bank · pot)" value={toPotId} onChange={(e) => setToPotId(e.target.value)} error={fromPotId === toPotId ? 'Choose a different pot.' : null}>
              {potOptions}
            </SelectField>
          </div>
        )}
        {kind !== 'salary' && (
          <TextField label={cross ? `Amount sent (${fromCurrency})` : 'Amount'} inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} suffix={fromCurrency} />
        )}
        {cross && (
          <TextField
            label={`Expected amount received (${toCurrency})`}
            inputMode="decimal"
            value={toText}
            onChange={(e) => setToText(e.target.value)}
            suffix={toCurrency}
            hint="You can correct it with the real amount when you confirm."
          />
        )}
        {kind === 'salary' && <p className="rounded-xl bg-surface p-3 text-sm text-ink-soft ring-1 ring-line">On this day you’ll get a card to confirm your salary and split it, using your split rules.</p>}

        <SelectField label="Day of month" value={day} onChange={(e) => setDay(Number(e.target.value))} hint={day > 28 ? 'In shorter months it happens on the last day.' : undefined}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {ordinal(d)}
            </option>
          ))}
        </SelectField>

        {kind !== 'salary' && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-soft">When it’s due</p>
            <Segmented
              label="When due"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'ask', label: 'Ask me first' },
                { value: 'auto', label: 'Add automatically' },
              ]}
            />
            <p className="mt-1.5 text-[13px] text-ink-muted">
              {mode === 'auto'
                ? 'Repeats every month on this day and updates the bank balance by itself.'
                : 'Every month on this day you’ll get a card on Home to confirm or change the amount.'}
            </p>
          </div>
        )}

        {existing && (
          <label className="flex min-h-11 items-center gap-3 text-[15px] text-ink">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5 accent-brand-700" />
            Active
          </label>
        )}

        <Button type="submit" size="lg" full disabled={!valid}>
          {existing ? 'Save changes' : 'Add recurring item'}
        </Button>
        {existing && (
          <Button variant="danger" full icon="trash" onClick={() => void remove()}>
            Delete
          </Button>
        )}
      </form>
    </>
  );
}
