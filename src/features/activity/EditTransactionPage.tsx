import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { useConfirm } from '../../components/ui/confirm-context';
import { SelectField, TextField } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { deleteTransaction, restoreTransaction, updateTransaction } from '../../db/actions';
import { useLedger, type Ledger } from '../../db/hooks';
import type { Transaction } from '../../db/types';
import { todayISO } from '../../lib/dates';
import { formatMoney, formatRate, parseMoney, toInputString } from '../../lib/money';

const TITLES: Record<Transaction['type'], string> = { expense: 'Expense', income: 'Money in', adjustment: 'Adjustment', transfer: 'Transfer' };

export default function EditTransactionPage() {
  const { id = '' } = useParams();
  const ledger = useLedger();
  if (!ledger) return null;
  const tx = ledger.transactions.find((t) => t.id === id);
  if (!tx) return <PageHeader title="Not found" close />;
  return <EditForm key={tx.id} tx={tx} ledger={ledger} />;
}

function EditForm({ tx, ledger }: { tx: Transaction; ledger: Ledger }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const isTransfer = tx.type === 'transfer';
  const [potId, setPotId] = useState(tx.potId ?? '');
  const currency = ledger.currencyOfPot(isTransfer ? tx.fromPotId : potId);
  const toCurrency = ledger.currencyOfPot(tx.toPotId);
  const cross = isTransfer && currency !== toCurrency;
  const [amountText, setAmountText] = useState(toInputString(tx.amount, currency));
  const [toText, setToText] = useState(tx.toAmount !== null ? toInputString(tx.toAmount, toCurrency) : '');
  const [note, setNote] = useState(tx.note);
  const [date, setDate] = useState(tx.date);

  const amount = parseMoney(amountText, currency);
  const toAmount = cross ? parseMoney(toText, toCurrency) : amount;
  const amountOk = amount !== null && (tx.type === 'adjustment' ? amount !== 0 : amount > 0);
  const valid = amountOk && (!cross || (toAmount !== null && toAmount > 0));
  const samePotCurrency = (id: string) => ledger.currencyOfPot(id) === ledger.currencyOfPot(tx.potId);

  const save = async () => {
    if (!valid || amount === null) return;
    await updateTransaction(tx.id, {
      amount,
      note: note.trim(),
      date,
      ...(isTransfer ? { toAmount } : { potId: potId || tx.potId }),
    });
    navigate(-1);
    toast({ message: 'Saved', tone: 'success' });
  };

  const remove = async () => {
    const ok = await confirm({ title: 'Delete this entry?', body: 'Pot balances will be updated.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    const removed = await deleteTransaction(tx.id);
    navigate(-1);
    toast({ message: 'Deleted', action: removed ? { label: 'Undo', onClick: () => void restoreTransaction(removed) } : undefined });
  };

  return (
    <>
      <PageHeader title={`Edit ${TITLES[tx.type].toLowerCase()}`} close />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {isTransfer ? (
          <p className="rounded-xl bg-white p-3 text-[15px] text-ink ring-1 ring-line">
            {ledger.potLabel(tx.fromPotId)} → {ledger.potLabel(tx.toPotId)}
          </p>
        ) : (
          <SelectField label="Pot" value={potId} onChange={(e) => setPotId(e.target.value)} hint="Only pots in the same currency are listed.">
            {ledger.pots
              .filter((p) => samePotCurrency(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {ledger.potLabel(p.id)}
                </option>
              ))}
          </SelectField>
        )}
        <TextField
          label={cross ? `Amount sent (${currency})` : 'Amount'}
          inputMode="decimal"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          suffix={currency}
          hint={tx.type === 'adjustment' ? 'Use a minus sign for money taken out.' : undefined}
          error={amountText && !amountOk ? 'Enter a valid amount.' : null}
        />
        {cross && (
          <TextField
            label={`Amount received (${toCurrency})`}
            inputMode="decimal"
            value={toText}
            onChange={(e) => setToText(e.target.value)}
            suffix={toCurrency}
            hint={tx.rate ? `Recorded rate: 1 ${currency} = ${formatRate(tx.rate)} ${toCurrency}` : undefined}
          />
        )}
        <TextField label="Note" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
        <TextField label="Date" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value || tx.date)} />
        {tx.batchId && tx.source === 'salary' && (
          <p className="text-[13px] text-ink-muted">Part of a salary split of {formatMoney(ledger.transactions.filter((t) => t.batchId === tx.batchId && t.type === 'income').reduce((a, t) => a + t.amount, 0), currency)}.</p>
        )}
        <Button type="submit" size="lg" full disabled={!valid}>
          Save changes
        </Button>
        <Button variant="danger" full icon="trash" onClick={() => void remove()}>
          Delete
        </Button>
      </form>
    </>
  );
}
