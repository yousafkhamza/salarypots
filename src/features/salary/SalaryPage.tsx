import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PotDot } from '../../components/PotDot';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { TextField } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/PageHeader';
import { useToast } from '../../components/ui/toast-context';
import { deleteBatch, receiveSalary } from '../../db/actions';
import { useLedger } from '../../db/hooks';
import { setMeta } from '../../db/meta';
import { todayISO } from '../../lib/dates';
import { rolloverAmount } from '../../lib/finance';
import { formatMoney, parseMoney, toInputString } from '../../lib/money';
import { haptic } from '../../lib/platform';
import { computeSplit, validateSplit } from '../../lib/split';
import { markPending } from '../recurring/engine';

export default function SalaryPage() {
  const ledger = useLedger();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const pendingId = params.get('pending');
  const settings = ledger?.settings;
  const account = settings?.salaryAccountId ? ledger?.accountById.get(settings.salaryAccountId) : undefined;
  const currency = account?.currency ?? settings?.homeCurrency ?? 'AED';

  const [amountText, setAmountText] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const salaryText = amountText ?? (settings ? toInputString(settings.salaryAmount, currency) : '');
  const salary = parseMoney(salaryText, currency) ?? 0;

  const planned = useMemo(() => {
    if (!settings || !ledger) return [];
    const daily = ledger.pots.find((p) => p.kind === 'daily' && p.accountId === settings.salaryAccountId);
    if (!validateSplit(salary, settings.splitRules).ok) return [];
    return computeSplit(salary, settings.splitRules, daily?.id);
  }, [settings, ledger, salary]);

  if (!ledger || !settings) return null;
  if (!account || settings.splitRules.length === 0) {
    return (
      <>
        <PageHeader title="Salary received" close />
        <EmptyState icon="salary" title="Set up your salary split first" body="Tell us how much you earn and which pots it goes to." action={<Link to="/settings/salary" className="font-semibold text-brand-700">Open salary settings</Link>} />
      </>
    );
  }

  const allocations = planned.map((a) => {
    const text = overrides[a.potId];
    const parsed = text !== undefined ? parseMoney(text, currency) : null;
    return { potId: a.potId, amount: text !== undefined ? (parsed ?? 0) : a.amount };
  });
  const allocated = allocations.reduce((s, a) => s + a.amount, 0);
  const unassigned = salary - allocated;

  const sweeps = ledger.pots
    .filter((p) => p.kind === 'daily' && p.rollover?.mode === 'sweep' && p.rollover.targetPotId && ledger.potById.has(p.rollover.targetPotId))
    .map((p) => ({ fromPotId: p.id, toPotId: p.rollover?.targetPotId as string, amount: rolloverAmount(ledger.balances.get(p.id) ?? 0, p.rollover) }))
    .filter((s) => s.amount > 0 && ledger.currencyOfPot(s.fromPotId) === ledger.currencyOfPot(s.toPotId));

  const bankMoves = new Map<string, number>();
  for (const a of allocations) {
    const accId = ledger.potById.get(a.potId)?.accountId;
    if (accId && accId !== account.id && a.amount > 0) bankMoves.set(accId, (bankMoves.get(accId) ?? 0) + a.amount);
  }

  const valid = salary > 0 && planned.length > 0 && unassigned === 0 && allocations.every((a) => a.amount >= 0);

  const confirm = async () => {
    setSaving(true);
    const batchId = await receiveSalary({ date, allocations, sweeps });
    if (pendingId) await markPending(pendingId, 'confirmed');
    await setMeta('salaryBackupPrompt', true);
    haptic([12, 40, 12]);
    navigate('/', { replace: true });
    toast({
      message: `${formatMoney(salary, currency)} split into ${allocations.filter((a) => a.amount > 0).length} pots`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: async () => {
          await deleteBatch(batchId);
          if (pendingId) await markPending(pendingId, 'pending');
          await setMeta('salaryBackupPrompt', false);
        },
      },
    });
  };

  return (
    <>
      <PageHeader title="Salary received" subtitle={`Into ${account.name}`} close />
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <TextField label="Amount received" inputMode="decimal" value={salaryText} onChange={(e) => { setAmountText(e.target.value); setOverrides({}); }} suffix={currency} />
        <TextField label="Date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} className="w-40" />
      </div>

      {sweeps.length > 0 && (
        <>
          <SectionTitle>Leftover from last cycle</SectionTitle>
          <Card className="divide-y divide-line/70">
            {sweeps.map((s) => (
              <p key={s.fromPotId} className="p-4 text-[15px] text-ink">
                {formatMoney(s.amount, currency)} from <strong>{ledger.potById.get(s.fromPotId)?.name}</strong> moves to <strong>{ledger.potById.get(s.toPotId)?.name}</strong>
              </p>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Preview — edit any amount</SectionTitle>
      {planned.length === 0 ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Enter the amount to see the split.</p>
      ) : (
        <Card className="divide-y divide-line/70">
          {allocations.map((a) => {
            const pot = ledger.potById.get(a.potId);
            if (!pot) return null;
            const id = `alloc-${a.potId}`;
            return (
              <div key={a.potId} className="flex items-center gap-3 px-4 py-2.5">
                <PotDot color={pot.color} />
                <label htmlFor={id} className="min-w-0 flex-1 text-[15px] text-ink">
                  <span className="block truncate">{pot.name}</span>
                  {pot.accountId !== account.id && <span className="block truncate text-[12px] text-ink-muted">{ledger.accountById.get(pot.accountId)?.name}</span>}
                </label>
                <input
                  id={id}
                  inputMode="decimal"
                  value={overrides[a.potId] ?? toInputString(a.amount, currency)}
                  onChange={(e) => setOverrides((o) => ({ ...o, [a.potId]: e.target.value }))}
                  className="min-h-11 w-32 rounded-xl border border-line px-3 text-right text-[16px] tabular focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
                />
              </div>
            );
          })}
        </Card>
      )}
      {planned.length > 0 && unassigned !== 0 && (
        <p role="alert" className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {unassigned > 0 ? `${formatMoney(unassigned, currency)} still to assign.` : `${formatMoney(-unassigned, currency)} more than the salary.`}
        </p>
      )}
      {!validateSplit(salary, settings.splitRules).ok && salary > 0 && (
        <p className="mt-2 text-sm text-amber-900">
          Your split rules don’t fit this amount. <Link to="/settings/salary" className="font-semibold underline">Edit split</Link>
        </p>
      )}
      {bankMoves.size > 0 && valid && (
        <Card className="mt-4 p-4">
          <p className="text-[15px] font-semibold text-ink">Move in your bank app</p>
          <ul className="mt-2 space-y-1 text-[14px] text-ink-soft">
            {[...bankMoves].map(([accId, amt]) => (
              <li key={accId} className="flex justify-between gap-3">
                <span className="truncate">
                  {account.name} → {ledger.accountById.get(accId)?.name}
                </span>
                <span className="font-semibold tabular text-ink">{formatMoney(amt, currency)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="mt-6">
        <Button size="lg" full disabled={!valid} loading={saving} onClick={() => void confirm()}>
          Split {salary > 0 ? formatMoney(salary, currency) : 'salary'}
        </Button>
      </div>
    </>
  );
}
