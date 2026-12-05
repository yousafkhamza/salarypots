import { useMemo, useState } from 'react';
import { TxRow } from '../../components/TxRow';
import { describeTx } from '../../components/txText';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { SelectField } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { useLedger } from '../../db/hooks';
import type { TxType } from '../../db/types';
import { formatDate, formatPeriod, periodOf } from '../../lib/dates';
import { toInputString } from '../../lib/money';

const TYPE_LABEL: Record<TxType, string> = { expense: 'Spending', income: 'Money in', transfer: 'Transfers', adjustment: 'Adjustments' };

export default function ActivityPage() {
  const ledger = useLedger();
  const [query, setQuery] = useState('');
  const [accountId, setAccountId] = useState('');
  const [potId, setPotId] = useState('');
  const [type, setType] = useState<TxType | ''>('');
  const [month, setMonth] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const months = useMemo(() => {
    if (!ledger) return [];
    return [...new Set(ledger.transactions.map((t) => periodOf(t.date)))].sort().reverse();
  }, [ledger]);

  const filtered = useMemo(() => {
    if (!ledger) return [];
    const q = query.trim().toLowerCase();
    const potsInAccount = accountId ? new Set(ledger.pots.filter((p) => p.accountId === accountId).map((p) => p.id)) : null;
    return ledger.transactions
      .filter((t) => {
        const ids = [t.potId, t.fromPotId, t.toPotId].filter(Boolean) as string[];
        if (potsInAccount && !ids.some((id) => potsInAccount.has(id))) return false;
        if (potId && !ids.includes(potId)) return false;
        if (type && t.type !== type) return false;
        if (month && periodOf(t.date) !== month) return false;
        if (q) {
          const text = `${describeTx(t, ledger)} ${ids.map((id) => ledger.potById.get(id)?.name ?? '').join(' ')} ${toInputString(t.amount, ledger.currencyOfPot(t.potId ?? t.fromPotId))}`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
  }, [ledger, query, accountId, potId, type, month]);

  if (!ledger) return null;
  const activeFilters = [accountId, potId, type, month].filter(Boolean).length;
  const groups = new Map<string, typeof filtered>();
  for (const tx of filtered.slice(0, 300)) {
    const list = groups.get(tx.date) ?? [];
    list.push(tx);
    groups.set(tx.date, list);
  }

  return (
    <>
      <PageHeader title="Activity" />
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <label htmlFor="activity-search" className="sr-only">
            Search activity
          </label>
          <input
            id="activity-search"
            type="search"
            placeholder="Search notes, pots, amounts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="block min-h-12 w-full rounded-xl border border-line bg-white pl-10 pr-3 text-[16px] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
        </div>
        <button
          type="button"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((v) => !v)}
          className="relative min-h-12 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink"
        >
          Filters
          {activeFilters > 0 && <span className="ml-1.5 rounded-full bg-brand-700 px-1.5 text-[11px] text-white">{activeFilters}</span>}
        </button>
      </div>

      {showFilters && (
        <Card className="anim-fade mt-2 grid grid-cols-2 gap-3 p-3">
          {ledger.accounts.length > 1 && (
            <SelectField label="Account" value={accountId} onChange={(e) => { setAccountId(e.target.value); setPotId(''); }}>
              <option value="">All accounts</option>
              {ledger.accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </SelectField>
          )}
          <SelectField label="Pot" value={potId} onChange={(e) => setPotId(e.target.value)}>
            <option value="">All pots</option>
            {ledger.pots
              .filter((p) => !accountId || p.accountId === accountId)
              .map((p) => (
                <option key={p.id} value={p.id}>{accountId ? p.name : ledger.potLabel(p.id)}</option>
              ))}
          </SelectField>
          <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value as TxType | '')}>
            <option value="">All types</option>
            {(Object.keys(TYPE_LABEL) as TxType[]).map((t) => (
              <option key={t} value={t}>{TYPE_LABEL[t]}</option>
            ))}
          </SelectField>
          <SelectField label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>{formatPeriod(m)}</option>
            ))}
          </SelectField>
          {activeFilters > 0 && (
            <button type="button" className="col-span-2 min-h-11 text-sm font-semibold text-brand-700" onClick={() => { setAccountId(''); setPotId(''); setType(''); setMonth(''); }}>
              Clear filters
            </button>
          )}
        </Card>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon="activity"
          title={ledger.transactions.length === 0 ? 'No activity yet' : 'Nothing matches'}
          body={ledger.transactions.length === 0 ? 'Tap + to log your first expense. It takes three seconds.' : 'Try a different search or clear the filters.'}
        />
      ) : (
        <div className="mt-4 space-y-4">
          {[...groups.entries()].map(([date, list]) => (
            <section key={date}>
              <h2 className="mb-1.5 px-1 text-[13px] font-semibold text-ink-muted">{formatDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</h2>
              <Card className="divide-y divide-line/70 overflow-hidden">
                {list.map((tx) => (
                  <TxRow key={tx.id} tx={tx} ledger={ledger} />
                ))}
              </Card>
            </section>
          ))}
          {filtered.length > 300 && <p className="text-center text-sm text-ink-muted">Showing the latest 300. Use filters to see more.</p>}
        </div>
      )}
    </>
  );
}
