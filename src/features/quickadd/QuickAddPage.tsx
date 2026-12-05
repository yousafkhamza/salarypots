import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PotPicker } from '../../components/PotPicker';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { AmountInput } from '../../components/ui/AmountInput';
import { PageHeader } from '../../components/ui/PageHeader';
import { Segmented } from '../../components/ui/Segmented';
import { useToast } from '../../components/ui/toast-context';
import { addExpense, addIncome, deleteTransaction } from '../../db/actions';
import { findDailyPot, useLedger } from '../../db/hooks';
import { todayISO } from '../../lib/dates';
import { formatMoney, parseMoney } from '../../lib/money';
import { haptic } from '../../lib/platform';

export default function QuickAddPage() {
  const ledger = useLedger();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const [value, setValue] = useState('');
  const [potId, setPotId] = useState<string | null>(params.get('pot'));
  const [showMore, setShowMore] = useState(false);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState<'expense' | 'income'>(params.get('type') === 'income' ? 'income' : 'expense');
  const income = type === 'income';

  if (!ledger) return null;
  const selected = potId ?? findDailyPot(ledger)?.id ?? ledger.pots[0]?.id ?? null;
  const currency = ledger.currencyOfPot(selected);
  const amount = parseMoney(value, currency) ?? 0;

  const save = async () => {
    if (saving || !selected || amount <= 0) return;
    setSaving(true);
    const tx = income ? await addIncome(selected, amount, date, note) : await addExpense({ potId: selected, amount, date, note });
    haptic([10, 30, 10]);
    navigate('/', { replace: true });
    toast({
      message: `${formatMoney(amount, currency)} ${income ? 'into' : 'from'} ${ledger.potById.get(selected)?.name ?? 'pot'}`,
      tone: 'success',
      action: { label: 'Undo', onClick: () => void deleteTransaction(tx.id) },
    });
  };

  return (
    <form
      className="flex flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <PageHeader title={income ? 'Add money' : 'Add expense'} close />
      <Segmented
        label="Type"
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Money in' },
        ]}
      />
      <div className="py-4">
        <AmountInput value={value} currency={currency} onChange={setValue} label={income ? 'Amount received' : 'Amount spent'} autoFocus />
      </div>
      <p className="mb-2 text-sm font-medium text-ink-soft">{income ? 'Into' : 'Paid from'}</p>
      <PotPicker ledger={ledger} value={selected} onChange={setPotId} label={income ? 'Into pot' : 'From pot'} />
      <div className="mt-3">
        {showMore ? (
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <TextField label="Note" placeholder={income ? 'e.g. Bonus, refund, interest' : 'e.g. Groceries'} maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
            <TextField label="Date" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value || todayISO())} className="w-40" />
          </div>
        ) : (
          <button type="button" onClick={() => setShowMore(true)} className="min-h-11 text-[15px] font-semibold text-brand-700">
            + Add note or change date
          </button>
        )}
      </div>
      <div className="pt-5">
        <Button type="submit" size="lg" full disabled={amount <= 0 || !selected} loading={saving}>
          {income ? 'Save money in' : 'Save expense'}
        </Button>
        <p className="mt-2 hidden text-center text-[13px] text-ink-muted sm:block">Tip: type the amount and press Enter to save.</p>
      </div>
    </form>
  );
}
