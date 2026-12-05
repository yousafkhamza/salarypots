import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PotPicker } from '../../components/PotPicker';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { addTransfer, deleteTransaction } from '../../db/actions';
import { useLedger } from '../../db/hooks';
import { todayISO } from '../../lib/dates';
import { convertMinor, effectiveRate, formatMoney, formatRate, parseMoney, toInputString } from '../../lib/money';
import { haptic } from '../../lib/platform';
import { latestRate } from '../../lib/rates';

export default function TransferPage() {
  const ledger = useLedger();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const [fromId, setFromId] = useState<string | null>(params.get('fromPot'));
  const [toId, setToId] = useState<string | null>(params.get('toPot'));
  const [amountText, setAmountText] = useState('');
  const [receivedText, setReceivedText] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  if (!ledger) return null;
  const fromAccount = params.get('from');
  const from = fromId ?? ledger.pots.find((p) => !fromAccount || p.accountId === fromAccount)?.id ?? null;
  const fromCurrency = ledger.currencyOfPot(from);
  const toCurrency = ledger.currencyOfPot(toId);
  const cross = !!toId && fromCurrency !== toCurrency;
  const amount = parseMoney(amountText, fromCurrency) ?? 0;
  const received = cross ? (parseMoney(receivedText, toCurrency) ?? 0) : amount;
  const lastRate = cross ? latestRate(ledger.transactions, ledger.currencyOfPot, fromCurrency, toCurrency, ledger.settings?.manualRates) : null;
  const rate = cross && amount > 0 && received > 0 ? effectiveRate(amount, fromCurrency, received, toCurrency) : null;
  const fromBalance = from ? (ledger.balances.get(from) ?? 0) : 0;
  const valid = !!from && !!toId && from !== toId && amount > 0 && (!cross || received > 0);

  if (ledger.pots.length < 2) {
    return (
      <>
        <PageHeader title="Move money" close />
        <p className="text-ink-soft">You need at least two pots to move money.</p>
      </>
    );
  }

  const save = async () => {
    if (!valid || !from || !toId) return;
    setSaving(true);
    const tx = await addTransfer({ fromPotId: from, toPotId: toId, amount, toAmount: received, date, note });
    haptic([10, 30, 10]);
    navigate(-1);
    toast({
      message: `Moved ${formatMoney(amount, fromCurrency)} to ${ledger.potLabel(toId)}`,
      tone: 'success',
      action: { label: 'Undo', onClick: () => void deleteTransaction(tx.id) },
    });
  };

  return (
    <>
      <PageHeader title="Move money" subtitle="Between pots or accounts" close />
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-medium text-ink-soft">From</p>
          <PotPicker ledger={ledger} value={from} onChange={setFromId} label="From pot" />
        </div>
        <div className="flex justify-center text-ink-muted" aria-hidden="true">
          <Icon name="arrowDown" />
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-ink-soft">To</p>
          <PotPicker ledger={ledger} value={toId} onChange={setToId} label="To pot" filter={(id) => id !== from} />
        </div>

        <TextField
          label={cross ? `Amount sent (${fromCurrency})` : 'Amount'}
          inputMode="decimal"
          placeholder="0.00"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          suffix={fromCurrency}
          hint={from ? `${formatMoney(fromBalance, fromCurrency)} available in ${ledger.potById.get(from)?.name}` : undefined}
          error={amount > fromBalance && amount > 0 ? 'That’s more than this pot holds — it will go negative.' : null}
        />

        {cross && (
          <div className="space-y-2">
            <TextField
              label={`Amount received (${toCurrency})`}
              inputMode="decimal"
              placeholder="As shown by your bank or exchange"
              value={receivedText}
              onChange={(e) => setReceivedText(e.target.value)}
              suffix={toCurrency}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2.5 text-[13px] text-ink-soft ring-1 ring-line">
              <span>
                {rate ? (
                  <>
                    Effective rate: <strong className="tabular text-ink">1 {fromCurrency} = {formatRate(rate)} {toCurrency}</strong>
                  </>
                ) : (
                  'Enter both amounts to record the real rate.'
                )}
              </span>
              {lastRate && amount > 0 && !receivedText && (
                <button
                  type="button"
                  className="min-h-9 font-semibold text-brand-700"
                  onClick={() => setReceivedText(toInputString(convertMinor(amount, fromCurrency, toCurrency, lastRate), toCurrency))}
                >
                  Use rate ({formatRate(lastRate)})
                </button>
              )}
            </div>
            <Link to="/settings/rates" className="inline-block min-h-11 py-2 text-[13px] font-semibold text-brand-700">
              See rate history
            </Link>
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto] gap-3">
          <TextField label="Note (optional)" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder={cross ? 'e.g. Sent home' : ''} />
          <TextField label="Date" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value || todayISO())} className="w-40" />
        </div>

        <Button size="lg" full disabled={!valid} loading={saving} onClick={() => void save()}>
          Move {amount > 0 ? formatMoney(amount, fromCurrency) : 'money'}
        </Button>
      </div>
    </>
  );
}
