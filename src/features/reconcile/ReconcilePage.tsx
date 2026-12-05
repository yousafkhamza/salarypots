import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PotDot } from '../../components/PotDot';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { SelectField, TextField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { recordReconciliation } from '../../db/actions';
import { db } from '../../db/db';
import { findDailyPot, useLedger } from '../../db/hooks';
import type { ReconcileResolution } from '../../db/types';
import { formatDate } from '../../lib/dates';
import { reconcile } from '../../lib/finance';
import { formatMoney, parseMoney } from '../../lib/money';

const RESOLUTION_LABEL: Record<ReconcileResolution, string> = {
  matched: 'Matched',
  assigned: 'Assigned to pot',
  expense: 'Logged as missed expense',
  ignored: 'Ignored',
};

export default function ReconcilePage() {
  const { accountId = '' } = useParams();
  const ledger = useLedger();
  const navigate = useNavigate();
  const toast = useToast();
  const [actualText, setActualText] = useState('');
  const [checked, setChecked] = useState(false);
  const [potId, setPotId] = useState<string>('');
  const history = useLiveQuery(() => db.reconciliations.where('accountId').equals(accountId).reverse().sortBy('createdAt'), [accountId]);

  if (!ledger) return null;
  const account = ledger.accountById.get(accountId);
  if (!account) return <PageHeader title="Account not found" close />;
  const pots = ledger.pots.filter((p) => p.accountId === accountId);
  const expected = ledger.accountBalance(accountId);
  const actual = parseMoney(actualText, account.currency);
  const result = actual !== null ? reconcile(expected, actual) : null;
  const daily = findDailyPot(ledger);
  const targetPot = potId || (daily?.accountId === accountId ? daily.id : pots[0]?.id) || '';

  const resolve = async (resolution: ReconcileResolution) => {
    if (actual === null) return;
    await recordReconciliation({ accountId, expected, actual, resolution, potId: resolution === 'ignored' || resolution === 'matched' ? null : targetPot });
    navigate(-1);
    toast({ message: resolution === 'matched' ? 'All matched — nice!' : `Balance check saved: ${RESOLUTION_LABEL[resolution].toLowerCase()}`, tone: 'success' });
  };

  return (
    <>
      <PageHeader title="Balance check" subtitle={`${account.name} · ${account.currency}`} close />
      <Card className="p-4">
        <p className="text-sm text-ink-muted">SalaryPots thinks you have</p>
        <p className="text-[28px] font-bold tabular tracking-tight text-ink">{formatMoney(expected, account.currency)}</p>
      </Card>

      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (actual !== null) setChecked(true);
        }}
      >
        <TextField
          label="What does your bank app show?"
          inputMode="decimal"
          placeholder="0.00"
          value={actualText}
          onChange={(e) => {
            setActualText(e.target.value);
            setChecked(false);
          }}
          suffix={account.currency}
          autoFocus
        />
        {!checked && (
          <Button type="submit" size="lg" full disabled={actual === null}>
            Check
          </Button>
        )}
      </form>

      {checked && result && (
        <div className="anim-pop mt-4">
          {result.status === 'matched' ? (
            <Card className="border-brand-200 bg-brand-50 p-5 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-white">
                <Icon name="check" size={26} />
              </span>
              <p className="mt-3 text-lg font-semibold text-brand-900">Matched</p>
              <p className="text-sm text-brand-900/80">Your pots add up to exactly what’s in the bank.</p>
              <Button className="mt-4" full onClick={() => void resolve('matched')}>
                Save and close
              </Button>
            </Card>
          ) : (
            <Card className="border-amber-200 p-4">
              <p className="flex items-center gap-2 text-lg font-semibold text-amber-900">
                ⚠️ {formatMoney(Math.abs(result.diff), account.currency)} {result.status === 'less' ? 'missing' : 'extra'}
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {result.status === 'less'
                  ? 'Your bank has less than your pots. Maybe a payment you didn’t log?'
                  : 'Your bank has more than your pots. Maybe a refund or interest?'}
              </p>
              <div className="mt-4">
                <SelectField label="Which pot?" value={targetPot} onChange={(e) => setPotId(e.target.value)}>
                  {pots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(ledger.balances.get(p.id) ?? 0, account.currency)})
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="mt-3 grid gap-2">
                <Button onClick={() => void resolve('assigned')}>Assign difference to pot</Button>
                {result.status === 'less' && (
                  <Button variant="secondary" onClick={() => void resolve('expense')}>
                    Log as missed expense
                  </Button>
                )}
                <Button variant="ghost" onClick={() => void resolve('ignored')}>
                  Ignore for now
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {history && history.length > 0 && (
        <>
          <SectionTitle>Past checks</SectionTitle>
          <Card className="divide-y divide-line/70">
            {history.slice(0, 20).map((r) => {
              const pot = r.potId ? ledger.potById.get(r.potId) : undefined;
              return (
                <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[15px] text-ink">{formatDate(r.date, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    <p className="flex items-center gap-1.5 truncate text-[13px] text-ink-muted">
                      {RESOLUTION_LABEL[r.resolution]}
                      {pot && (
                        <>
                          · <PotDot color={pot.color} /> {pot.name}
                        </>
                      )}
                    </p>
                  </div>
                  <p className={`text-[15px] font-semibold tabular ${r.diff === 0 ? 'text-brand-800' : 'text-amber-800'}`}>
                    {r.diff === 0 ? '✓' : formatMoney(r.diff, account.currency, { signed: true })}
                  </p>
                </div>
              );
            })}
          </Card>
        </>
      )}
    </>
  );
}
