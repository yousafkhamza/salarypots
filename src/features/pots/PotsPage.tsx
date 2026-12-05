import { Link } from 'react-router-dom';
import { POT_COLOR_CLASSES, POT_KIND_LABELS } from '../../components/potColors';
import { Button } from '../../components/ui/Button';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { ProgressRing } from '../../components/ui/Progress';
import { useLedger } from '../../db/hooks';
import { currencyGroupLabel, currencyRegion, formatMoney } from '../../lib/money';

/**
 * Pots grouped by currency ("UAE · AED", "India · INR"), the salary's currency first,
 * rather than one list per bank. Each pot shows the bank it is kept in, and each group
 * ends with its banks' balances and a balance check.
 */
export default function PotsPage() {
  const ledger = useLedger();
  if (!ledger) return null;
  const salaryCurrency = ledger.accountById.get(ledger.settings?.salaryAccountId ?? '')?.currency ?? ledger.accounts[0]?.currency;
  const sides = [...new Set([salaryCurrency, ...ledger.accounts.map((a) => a.currency)].filter(Boolean) as string[])].filter((c) =>
    ledger.accounts.some((a) => a.currency === c),
  );
  const multiBank = ledger.accounts.length > 1;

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
      {sides.map((cur) => {
        const banks = ledger.accounts.filter((a) => a.currency === cur);
        const bankIds = new Set(banks.map((b) => b.id));
        const pots = ledger.pots.filter((p) => bankIds.has(p.accountId));
        const total = banks.reduce((sum, b) => sum + ledger.accountBalance(b.id), 0);
        const label = currencyGroupLabel(cur);
        return (
          <section key={cur}>
            <SectionTitle action={<span className="text-[13px] font-semibold tabular text-ink-soft">{formatMoney(total, cur)}</span>}>{label}</SectionTitle>
            <div className="grid gap-2">
              {pots.map((pot) => {
                const balance = ledger.balances.get(pot.id) ?? 0;
                const colors = POT_COLOR_CLASSES[pot.color];
                const bank = ledger.accountById.get(pot.accountId)?.name;
                const detail = pot.goalAmount ? `Goal ${formatMoney(pot.goalAmount, cur, { trimZeroFraction: true })}` : POT_KIND_LABELS[pot.kind];
                return (
                  <Link key={pot.id} to={`/pots/${pot.id}`}>
                    <Card className="flex min-h-[72px] items-center gap-3 p-3.5 transition hover:border-brand-200">
                      {pot.goalAmount ? (
                        <ProgressRing value={balance / pot.goalAmount} size={46} stroke={5} label={`${pot.name} goal`} />
                      ) : (
                        <span className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl ${colors.soft} ${colors.text}`}>
                          <Icon name={pot.kind === 'daily' ? 'wallet' : pot.kind === 'savings' ? 'target' : pot.kind === 'bills' ? 'calendar' : 'pots'} size={20} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-ink">{pot.name}</p>
                        <p className="truncate text-[13px] text-ink-muted">{multiBank && bank ? `${bank} · ${detail}` : detail}</p>
                      </div>
                      <p className={`shrink-0 text-[17px] font-semibold tabular ${balance < 0 ? 'text-red-700' : 'text-ink'}`}>{formatMoney(balance, cur)}</p>
                    </Card>
                  </Link>
                );
              })}
              <Link
                to={`/pot/new?account=${banks[0]?.id ?? ''}`}
                className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-[14px] font-semibold text-brand-700 hover:bg-brand-50"
              >
                <Icon name="plus" size={16} /> {sides.length > 1 ? `Add ${currencyRegion(cur)} pot` : 'Add pot'}
              </Link>
            </div>
            {multiBank && (
              <Card className="mt-2 divide-y divide-line/70 overflow-hidden">
                <p className="px-4 pb-1 pt-3 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Banks</p>
                {banks.map((b) => (
                  <div key={b.id} className="flex min-h-12 items-center gap-3 px-4">
                    <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{b.name}</span>
                    <span className="text-[15px] font-semibold tabular text-ink">{formatMoney(ledger.accountBalance(b.id), b.currency)}</span>
                    <Link to={`/reconcile/${b.id}`} aria-label={`Balance check ${b.name}`} className="flex min-h-11 items-center gap-1 pl-2 text-[13px] font-semibold text-brand-700">
                      <Icon name="scale" size={16} /> Check
                    </Link>
                  </div>
                ))}
              </Card>
            )}
          </section>
        );
      })}
      <Link to="/settings/accounts" className="mt-6 block">
        <Button variant="soft" full icon="plus" tabIndex={-1}>
          Add account
        </Button>
      </Link>
    </>
  );
}
