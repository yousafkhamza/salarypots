import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { db } from '../../db/db';
import { useLedger } from '../../db/hooks';
import { formatDate, ordinal, todayISO } from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import { nextDueDate } from '../../lib/recurring';

export default function RecurringPage() {
  const ledger = useLedger();
  const items = useLiveQuery(() => db.recurring.orderBy('id').toArray(), []);
  if (!ledger || !items) return null;
  const today = todayISO();
  return (
    <>
      <PageHeader title="Recurring" subtitle="Monthly items" back="/settings" />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon="repeat"
            title="Nothing recurring yet"
            body="Add rent, EMIs, subscriptions, a monthly transfer to each bank, or regular money in. They repeat every month — added for you, or ask first."
            action={
              <Link to="/recurring/new">
                <Button icon="plus" tabIndex={-1}>
                  Add recurring item
                </Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="divide-y divide-line/70 overflow-hidden">
            {items
              .sort((a, b) => a.dayOfMonth - b.dayOfMonth)
              .map((r) => {
                const currency = ledger.currencyOfPot(r.kind === 'transfer' ? r.fromPotId : r.potId);
                const bank = (potId: string | null) => {
                  const pot = potId ? ledger.potById.get(potId) : undefined;
                  return pot ? `${ledger.accountById.get(pot.accountId)?.name ?? ''} · ${pot.name}` : '—';
                };
                const where = r.kind === 'transfer' ? `${bank(r.fromPotId)} → ${bank(r.toPotId)}` : r.kind === 'salary' ? 'Split into your pots' : bank(r.potId);
                return (
                  <Link key={r.id} to={`/recurring/${r.id}`} className={`flex min-h-[64px] items-center gap-3 px-4 py-2.5 hover:bg-surface ${r.active ? '' : 'opacity-60'}`}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon name={r.kind === 'salary' ? 'salary' : r.kind === 'transfer' ? 'transfer' : r.kind === 'income' ? 'plus' : 'repeat'} size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{r.title}</p>
                      <p className="truncate text-[13px] text-ink-soft">{where}</p>
                      <p className="truncate text-[13px] text-ink-muted">
                        {r.active ? `Next ${formatDate(nextDueDate(r, today))}` : 'Paused'} · {ordinal(r.dayOfMonth)} · {r.mode === 'auto' && r.kind !== 'salary' ? 'Auto-add' : 'Ask first'}
                      </p>
                    </div>
                    {r.kind !== 'salary' && (
                      <p className={`text-[15px] font-semibold tabular ${r.kind === 'income' ? 'text-brand-800' : 'text-ink'}`}>
                        {r.kind === 'income' ? '+' : ''}
                        {formatMoney(r.amount, currency)}
                      </p>
                    )}
                  </Link>
                );
              })}
          </Card>
          <Link to="/recurring/new" className="mt-4 block">
            <Button variant="soft" full icon="plus" tabIndex={-1}>
              Add recurring item
            </Button>
          </Link>
        </>
      )}
    </>
  );
}
