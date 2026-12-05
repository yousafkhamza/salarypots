import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { SelectField, TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/toast-context';
import { updateSettings } from '../../db/actions';
import type { Ledger } from '../../db/hooks';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useLedger } from '../../db/hooks';
import { formatDate, todayISO } from '../../lib/dates';
import { formatMoney, formatRate } from '../../lib/money';
import { ratePairs, rateHistory } from '../../lib/rates';

export default function RatesPage() {
  const ledger = useLedger();
  if (!ledger) return null;
  const pairs = ratePairs(ledger.transactions, ledger.currencyOfPot);
  return (
    <>
      <PageHeader title="Exchange rates" subtitle="From your transfers, or typed in" back="/settings" />
      <ManualRateForm ledger={ledger} />
      {pairs.length === 0 ? (
        <EmptyState icon="rate" title="No transfer rates yet" body="When you move money between accounts in different currencies, the real rate you got is saved here." />
      ) : (
        pairs.map(([from, to]) => {
          const history = rateHistory(ledger.transactions, ledger.currencyOfPot, from, to);
          const best = Math.max(...history.map((h) => h.rate));
          const avg = history.reduce((a, h) => a + h.rate, 0) / history.length;
          return (
            <section key={`${from}-${to}`}>
              <SectionTitle>
                {from} → {to}
              </SectionTitle>
              <Card className="mb-2 grid grid-cols-2 gap-2 p-4 text-sm">
                <div>
                  <p className="text-ink-muted">Best</p>
                  <p className="text-lg font-semibold tabular">{formatRate(best)}</p>
                </div>
                <div>
                  <p className="text-ink-muted">Average</p>
                  <p className="text-lg font-semibold tabular">{formatRate(avg)}</p>
                </div>
              </Card>
              <Card className="divide-y divide-line/70">
                {history.map((h) => (
                  <div key={h.txId} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-[15px] font-semibold tabular text-ink">1 {from} = {formatRate(h.rate)} {to}</p>
                      <p className="text-[13px] tabular text-ink-muted">
                        {formatMoney(h.sent, from)} → {formatMoney(h.received, to)}
                      </p>
                    </div>
                    <p className="text-[13px] text-ink-muted">{formatDate(h.date, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                ))}
              </Card>
            </section>
          );
        })
      )}
    </>
  );
}

function ManualRateForm({ ledger }: { ledger: Ledger }) {
  const toast = useToast();
  const currencies = [...new Set(ledger.accounts.map((a) => a.currency))];
  const home = ledger.settings?.homeCurrency ?? currencies[0] ?? 'AED';
  const [from, setFrom] = useState(currencies.includes(home) ? home : (currencies[0] ?? 'AED'));
  const [to, setTo] = useState(currencies.find((c) => c !== from) ?? '');
  const [rateText, setRateText] = useState('');
  if (currencies.length < 2) return null;
  const manual = ledger.settings?.manualRates ?? {};
  const rate = Number(rateText.trim());
  const valid = from !== to && !!to && rateText.trim() !== '' && Number.isFinite(rate) && rate > 0;
  const entries = Object.entries(manual);

  return (
    <>
      <SectionTitle>Set a rate</SectionTitle>
      <Card className="space-y-3 p-4">
        <p className="text-[13px] text-ink-muted">Used for combined totals and as a suggestion when you move money. A newer real transfer replaces it.</p>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="From" value={from} onChange={(e) => setFrom(e.target.value)}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
          <SelectField label="To" value={to} onChange={(e) => setTo(e.target.value)} error={from === to ? 'Pick another currency.' : null}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField label={`1 ${from} =`} inputMode="decimal" placeholder="e.g. 22.75" value={rateText} suffix={to} onChange={(e) => setRateText(e.target.value)} />
        <Button
          full
          disabled={!valid}
          onClick={async () => {
            const next = { ...manual, [`${from}>${to}`]: { rate, date: todayISO() } };
            delete next[`${to}>${from}`];
            await updateSettings({ manualRates: next });
            setRateText('');
            toast({ message: `Saved 1 ${from} = ${formatRate(rate)} ${to}`, tone: 'success' });
          }}
        >
          Save rate
        </Button>
      </Card>
      {entries.length > 0 && (
        <Card className="mt-2 divide-y divide-line/70">
          {entries.map(([key, v]) => {
            const [f, t] = key.split('>');
            return (
              <div key={key} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-[15px] font-semibold tabular text-ink">
                    1 {f} = {formatRate(v.rate)} {t}
                  </p>
                  <p className="text-[13px] text-ink-muted">Typed in · {formatDate(v.date, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const next = { ...manual };
                    delete next[key];
                    await updateSettings({ manualRates: next });
                  }}
                >
                  Remove
                </Button>
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
