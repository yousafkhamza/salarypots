import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { POT_COLOR_CLASSES, POT_KIND_LABELS } from '../../components/potColors';
import { Button } from '../../components/ui/Button';
import { useConfirm } from '../../components/ui/confirm-context';
import { cx } from '../../components/ui/cx';
import { SelectField, TextField } from '../../components/ui/Field';
import { PageHeader } from '../../components/ui/PageHeader';
import { Segmented } from '../../components/ui/Segmented';
import { useToast } from '../../components/ui/toast-context';
import { deletePot, potDeleteBlocker, savePot, type DeleteBlocker } from '../../db/actions';
import { useLedger, type Ledger } from '../../db/hooks';
import { POT_COLORS, type Pot, type PotColor, type PotKind } from '../../db/types';
import { todayISO } from '../../lib/dates';
import { parseMoney, toInputString } from '../../lib/money';

const BLOCKER_TEXT: Record<DeleteBlocker, string> = {
  'has-balance': 'Move the money out of this pot before deleting it.',
  'has-history': 'This pot has history. Delete or move its transactions first to keep your records accurate.',
  'in-split': 'This pot is part of your salary split. Remove it there first.',
  'last-pot': 'An account needs at least one pot.',
};

export default function PotEditPage() {
  const { id } = useParams();
  const ledger = useLedger();
  if (!ledger) return null;
  const pot = id ? ledger.potById.get(id) : undefined;
  if (id && !pot) return <PageHeader title="Pot not found" close />;
  return <PotForm key={id ?? 'new'} ledger={ledger} pot={pot} />;
}

function PotForm({ ledger, pot }: { ledger: Ledger; pot?: Pot }) {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [params] = useSearchParams();
  const askedAccount = params.get('account');
  const [name, setName] = useState(pot?.name ?? '');
  const [accountId, setAccountId] = useState(
    pot?.accountId ?? (askedAccount && ledger.accountById.has(askedAccount) ? askedAccount : ledger.accounts[0]?.id) ?? '',
  );
  const [kind, setKind] = useState<PotKind>(pot?.kind ?? 'savings');
  const [color, setColor] = useState<PotColor>(pot?.color ?? 'violet');
  const currency = ledger.accountById.get(accountId)?.currency ?? 'AED';
  const [goalText, setGoalText] = useState(pot?.goalAmount ? toInputString(pot.goalAmount, currency) : '');
  const [goalDate, setGoalDate] = useState(pot?.goalDate ?? '');
  const [rolloverMode, setRolloverMode] = useState<'carry' | 'sweep'>(pot?.rollover?.mode ?? 'carry');
  const [rolloverTarget, setRolloverTarget] = useState(pot?.rollover?.targetPotId ?? '');
  const [saving, setSaving] = useState(false);

  const goal = goalText.trim() ? parseMoney(goalText, currency) : null;
  const goalInvalid = goalText.trim() !== '' && (goal === null || goal <= 0);
  const sweepTargets = ledger.pots.filter((p) => p.id !== pot?.id && p.accountId === accountId);
  const sweepTarget = rolloverTarget || sweepTargets.find((p) => p.kind === 'savings')?.id || sweepTargets[0]?.id || '';
  const valid = name.trim().length > 0 && !!accountId && !goalInvalid;
  // A pot can move to another account (e.g. "Emergency fund" is really kept in ENBD).
  // Its history moves with it, so a currency change is only allowed for an unused pot outside the salary split.
  const potCurrency = pot ? ledger.accountById.get(pot.accountId)?.currency : undefined;
  const locked =
    !!pot &&
    (ledger.transactions.some((t) => t.potId === pot.id || t.fromPotId === pot.id || t.toPotId === pot.id) ||
      !!ledger.settings?.splitRules.some((r) => r.potId === pot.id));
  const accountChoices = locked ? ledger.accounts.filter((a) => a.currency === potCurrency) : ledger.accounts;

  const save = async () => {
    setSaving(true);
    const savedId = await savePot({
      id: pot?.id,
      accountId,
      name,
      kind,
      color,
      goalAmount: goal,
      goalDate: goal && goalDate ? goalDate : null,
      rollover: kind === 'daily' ? { mode: rolloverMode, targetPotId: rolloverMode === 'sweep' ? sweepTarget || null : null } : null,
    });
    navigate(`/pots/${savedId}`, { replace: true });
    toast({ message: pot ? 'Pot updated' : 'Pot created', tone: 'success' });
  };

  const remove = async () => {
    if (!pot) return;
    const blocker = await potDeleteBlocker(pot.id);
    if (blocker) {
      toast({ message: BLOCKER_TEXT[blocker], tone: 'error', durationMs: 5000 });
      return;
    }
    const ok = await confirm({ title: `Delete “${pot.name}”?`, body: 'Recurring items that use this pot will be removed too.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    await deletePot(pot.id);
    navigate('/pots', { replace: true });
    toast({ message: 'Pot deleted' });
  };

  return (
    <>
      <PageHeader title={pot ? 'Edit pot' : 'New pot'} close />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void save();
        }}
      >
        <TextField label="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. New phone" autoFocus={!pot} />
        {ledger.accounts.length > 1 && (
          <SelectField
            label="Kept in account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            hint={
              pot && pot.accountId !== accountId
                ? `Its balance and history move to ${ledger.accountById.get(accountId)?.name ?? 'that account'}.`
                : locked
                  ? `This pot has history, so it can only move to another ${potCurrency} account.`
                  : 'Which bank this money really sits in.'
            }
          >
            {accountChoices.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {a.currency}
              </option>
            ))}
          </SelectField>
        )}
        <SelectField label="Type" value={kind} onChange={(e) => setKind(e.target.value as PotKind)} hint={kind === 'daily' ? 'Your first daily pot powers “Safe to spend today”.' : undefined}>
          {(Object.keys(POT_KIND_LABELS) as PotKind[]).map((k) => (
            <option key={k} value={k}>
              {POT_KIND_LABELS[k]}
            </option>
          ))}
        </SelectField>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink-soft">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {POT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cx('flex h-11 w-11 items-center justify-center rounded-full ring-offset-2 transition', color === c && 'ring-2 ring-ink')}
              >
                <span className={`h-7 w-7 rounded-full ${POT_COLOR_CLASSES[c].dot}`} />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="mb-3 font-semibold text-ink">Goal (optional)</p>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Target" inputMode="decimal" placeholder="0.00" value={goalText} onChange={(e) => setGoalText(e.target.value)} suffix={currency} error={goalInvalid ? 'Enter a valid amount.' : null} />
            <TextField label="By (optional)" type="date" min={todayISO()} value={goalDate} disabled={!goal} onChange={(e) => setGoalDate(e.target.value)} />
          </div>
        </div>

        {kind === 'daily' && (
          <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
            <p className="font-semibold text-ink">When salary arrives, leftover money…</p>
            <Segmented
              label="Rollover"
              value={rolloverMode}
              onChange={setRolloverMode}
              options={[
                { value: 'carry', label: 'Carries over' },
                { value: 'sweep', label: 'Moves to savings' },
              ]}
            />
            {rolloverMode === 'sweep' &&
              (sweepTargets.length > 0 ? (
                <SelectField label="Move it to" value={sweepTarget} onChange={(e) => setRolloverTarget(e.target.value)}>
                  {sweepTargets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectField>
              ) : (
                <p className="text-sm text-amber-800">Create another pot in this account first.</p>
              ))}
          </div>
        )}

        <Button type="submit" size="lg" full disabled={!valid} loading={saving}>
          {pot ? 'Save changes' : 'Create pot'}
        </Button>
        {pot && (
          <Button variant="danger" full icon="trash" onClick={() => void remove()}>
            Delete pot
          </Button>
        )}
      </form>
    </>
  );
}
