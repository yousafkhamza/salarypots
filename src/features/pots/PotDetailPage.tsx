import { Link, useParams } from 'react-router-dom';
import { POT_KIND_LABELS } from '../../components/potColors';
import { PotDot } from '../../components/PotDot';
import { TxRow } from '../../components/TxRow';
import { Card, SectionTitle } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { ProgressRing } from '../../components/ui/Progress';
import { useLedger } from '../../db/hooks';
import { formatDate, todayISO } from '../../lib/dates';
import { goalProgress } from '../../lib/finance';
import { formatMoney } from '../../lib/money';
import { computeSplit, validateSplit } from '../../lib/split';

export default function PotDetailPage() {
  const { id = '' } = useParams();
  const ledger = useLedger();
  if (!ledger) return null;
  const pot = ledger.potById.get(id);
  if (!pot) return <EmptyState icon="pots" title="Pot not found" action={<Link to="/pots" className="font-semibold text-brand-700">Back to pots</Link>} />;
  const account = ledger.accountById.get(pot.accountId);
  const currency = account?.currency ?? 'AED';
  const balance = ledger.balances.get(pot.id) ?? 0;
  const settings = ledger.settings;
  const monthly =
    settings && validateSplit(settings.salaryAmount, settings.splitRules).ok
      ? (computeSplit(settings.salaryAmount, settings.splitRules).find((a) => a.potId === pot.id)?.amount ?? 0)
      : 0;
  const goal = pot.goalAmount ? goalProgress(balance, pot.goalAmount, todayISO(), pot.goalDate, monthly) : null;
  const history = ledger.transactions
    .filter((t) => t.potId === pot.id || t.fromPotId === pot.id || t.toPotId === pot.id)
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  const rolloverTarget = pot.rollover?.targetPotId ? ledger.potById.get(pot.rollover.targetPotId) : undefined;

  return (
    <>
      <PageHeader
        title={pot.name}
        subtitle={`${account?.name ?? ''} · ${POT_KIND_LABELS[pot.kind]}`}
        back="/pots"
        action={
          <Link to={`/pot/${pot.id}/edit`} aria-label="Edit pot" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-line/60">
            <Icon name="edit" />
          </Link>
        }
      />
      <Card className="p-5">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <p className="flex items-center gap-2 text-sm text-ink-muted">
              <PotDot color={pot.color} /> Balance
            </p>
            <p className={`text-[34px] font-bold tabular tracking-tight ${balance < 0 ? 'text-red-700' : 'text-ink'}`}>{formatMoney(balance, currency)}</p>
            {monthly > 0 && <p className="text-[13px] text-ink-muted">Gets {formatMoney(monthly, currency)} each payday</p>}
          </div>
          {goal && <ProgressRing value={goal.ratio} size={76} stroke={7} label="Goal progress" />}
        </div>
        {goal && pot.goalAmount && (
          <div className="mt-4 rounded-xl bg-surface p-3 text-[14px]">
            <p className="text-ink">
              Goal <strong className="tabular">{formatMoney(pot.goalAmount, currency)}</strong>
              {pot.goalDate && <> by {formatDate(pot.goalDate, { day: 'numeric', month: 'short', year: 'numeric' })}</>}
            </p>
            {goal.reached ? (
              <p className="mt-1 font-semibold text-brand-800">🎯 Goal reached!</p>
            ) : goal.onTrack === null ? (
              <p className="mt-1 text-ink-muted">{formatMoney(goal.remaining, currency)} to go</p>
            ) : goal.onTrack ? (
              <p className="mt-1 font-semibold text-brand-800">On track · needs {formatMoney(goal.perMonthNeeded ?? 0, currency)}/month</p>
            ) : (
              <p className="mt-1 font-semibold text-amber-800">
                Need {formatMoney((goal.perMonthNeeded ?? 0) - monthly, currency)} more per month
                <span className="block text-[13px] font-normal text-ink-muted">
                  {formatMoney(goal.perMonthNeeded ?? 0, currency)}/month for {goal.monthsLeft} months
                </span>
              </p>
            )}
          </div>
        )}
        {pot.kind === 'daily' && (
          <p className="mt-3 text-[13px] text-ink-muted">
            End of pay cycle: {pot.rollover?.mode === 'sweep' && rolloverTarget ? `leftover moves to ${rolloverTarget.name}` : 'leftover carries over'}
          </p>
        )}
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Link to={`/add?pot=${pot.id}`} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-white text-sm font-semibold text-brand-800 ring-1 ring-line hover:bg-brand-50">
          <Icon name="wallet" size={18} /> Spend
        </Link>
        <Link to={`/add?pot=${pot.id}&type=income`} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-white text-sm font-semibold text-brand-800 ring-1 ring-line hover:bg-brand-50">
          <Icon name="plus" size={18} /> Add money
        </Link>
        <Link to={`/transfer?fromPot=${pot.id}`} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-white text-sm font-semibold text-brand-800 ring-1 ring-line hover:bg-brand-50">
          <Icon name="transfer" size={18} /> Move
        </Link>
      </div>

      <SectionTitle>History</SectionTitle>
      {history.length === 0 ? (
        <Card>
          <EmptyState icon="activity" title="Nothing here yet" body="Spending, money in and transfers for this pot will show up here." />
        </Card>
      ) : (
        <Card className="divide-y divide-line/70 overflow-hidden">
          {history.slice(0, 100).map((tx) => (
            <TxRow key={tx.id} tx={tx} ledger={ledger} potId={pot.id} />
          ))}
        </Card>
      )}
    </>
  );
}
