import { Link } from 'react-router-dom';
import { POT_COLOR_CLASSES, POT_KIND_LABELS } from '../../components/potColors';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { ProgressRing } from '../../components/ui/Progress';
import { useLedger } from '../../db/hooks';
import { formatMoney } from '../../lib/money';

export default function PotsPage() {
  const ledger = useLedger();
  if (!ledger) return null;
  return (
    <>
      <PageHeader
        title="Pots"
        action={
          <Link to="/transfer" className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
            <Icon name="transfer" size={18} /> Move
          </Link>
        }
      />
      {ledger.accounts.map((acc) => (
        <section key={acc.id}>
          <SectionTitle
            action={
              <Link to={`/reconcile/${acc.id}`} className="flex min-h-11 items-center gap-1 px-1 text-[13px] font-semibold text-brand-700">
                <Icon name="scale" size={16} /> Balance check
              </Link>
            }
          >
            {acc.name} · {formatMoney(ledger.accountBalance(acc.id), acc.currency)}
          </SectionTitle>
          <div className="grid gap-2">
            {ledger.pots
              .filter((p) => p.accountId === acc.id)
              .map((pot) => {
                const balance = ledger.balances.get(pot.id) ?? 0;
                const colors = POT_COLOR_CLASSES[pot.color];
                return (
                  <Link key={pot.id} to={`/pots/${pot.id}`}>
                    <Card className="flex min-h-[72px] items-center gap-3 p-3.5 transition hover:border-brand-200">
                      {pot.goalAmount ? (
                        <ProgressRing value={balance / pot.goalAmount} size={46} stroke={5} label={`${pot.name} goal`} />
                      ) : (
                        <span className={`flex h-[46px] w-[46px] items-center justify-center rounded-2xl ${colors.soft} ${colors.text}`}>
                          <Icon name={pot.kind === 'daily' ? 'wallet' : pot.kind === 'savings' ? 'target' : pot.kind === 'bills' ? 'calendar' : 'pots'} size={20} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-ink">{pot.name}</p>
                        <p className="text-[13px] text-ink-muted">
                          {pot.goalAmount ? `Goal ${formatMoney(pot.goalAmount, acc.currency, { trimZeroFraction: true })}` : POT_KIND_LABELS[pot.kind]}
                        </p>
                      </div>
                      <p className={`text-[17px] font-semibold tabular ${balance < 0 ? 'text-red-700' : 'text-ink'}`}>{formatMoney(balance, acc.currency)}</p>
                    </Card>
                  </Link>
                );
              })}
            <Link
              to={`/pot/new?account=${acc.id}`}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-[14px] font-semibold text-brand-700 hover:bg-brand-50"
            >
              <Icon name="plus" size={16} /> Add pot to {acc.name}
            </Link>
          </div>
        </section>
      ))}
      <Link to="/settings/accounts" className="mt-6 block">
        <Button variant="soft" full icon="plus" tabIndex={-1}>
          Add account
        </Button>
      </Link>
    </>
  );
}
