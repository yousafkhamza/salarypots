import { Link } from 'react-router-dom';
import { POT_COLOR_CLASSES } from '../../components/potColors';
import { PotDot } from '../../components/PotDot';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { ProgressBar } from '../../components/ui/Progress';
import type { Ledger } from '../../db/hooks';
import type { Account } from '../../db/types';
import { formatDate } from '../../lib/dates';
import { currencyGroupLabel, formatMoney } from '../../lib/money';
import type { OutlookItem } from '../recurring/outlook';

export function AccountCard({ account, ledger, outlook, until }: { account: Account; ledger: Ledger; outlook?: OutlookItem[]; until?: string }) {
  const pots = ledger.pots.filter((p) => p.accountId === account.id);
  const total = ledger.accountBalance(account.id);
  const positiveTotal = pots.reduce((a, p) => a + Math.max(0, ledger.balances.get(p.id) ?? 0), 0);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between p-4 pb-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-ink">{account.name}</p>
          <p className="text-[13px] text-ink-muted">{currencyGroupLabel(account.currency)}</p>
        </div>
        <p className="text-right text-[20px] font-bold tabular tracking-tight text-ink">{formatMoney(total, account.currency)}</p>
      </div>
      <ul className="divide-y divide-line/70 border-t border-line/70">
        {pots.map((pot) => {
          const balance = ledger.balances.get(pot.id) ?? 0;
          const ratio = pot.goalAmount ? balance / pot.goalAmount : positiveTotal > 0 ? Math.max(0, balance) / positiveTotal : 0;
          return (
            <li key={pot.id}>
              <Link to={`/pots/${pot.id}`} className="flex min-h-[56px] items-center gap-3 px-4 py-2.5 hover:bg-surface">
                <PotDot color={pot.color} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[15px] text-ink">{pot.name}</span>
                    <span className={`text-[15px] font-semibold tabular ${balance < 0 ? 'text-red-700' : 'text-ink'}`}>{formatMoney(balance, account.currency)}</span>
                  </div>
                  <ProgressBar
                    className="mt-1.5"
                    value={ratio}
                    barClass={POT_COLOR_CLASSES[pot.color].bar}
                    label={pot.goalAmount ? `${pot.name} goal progress` : `${pot.name} share of account`}
                  />
                </div>
              </Link>
            </li>
          );
        })}
        <li>
          <Link to={`/pot/new?account=${account.id}`} className="flex min-h-11 items-center gap-3 px-4 text-[14px] font-semibold text-brand-700 hover:bg-brand-50">
            <Icon name="plus" size={16} /> Add pot
          </Link>
        </li>
      </ul>
      {outlook && outlook.length > 0 && until && <Outlook items={outlook} total={total} currency={account.currency} until={until} />}
      <div className="grid grid-cols-2 border-t border-line/70">
        <Link to={`/reconcile/${account.id}`} className="flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-brand-800 hover:bg-brand-50">
          <Icon name="scale" size={18} /> Balance check
        </Link>
        <Link to={`/transfer?from=${account.id}`} className="flex min-h-12 items-center justify-center gap-2 border-l border-line/70 text-sm font-semibold text-brand-800 hover:bg-brand-50">
          <Icon name="transfer" size={18} /> Move money
        </Link>
      </div>
    </Card>
  );
}

function Outlook({ items, total, currency, until }: { items: OutlookItem[]; total: number; currency: string; until: string }) {
  const net = items.reduce((a, i) => a + i.delta, 0);
  const after = total + net;
  return (
    <details className="group border-t border-line/70">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <Icon name="repeat" size={18} className="shrink-0 text-ink-muted" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] text-ink">
            Due by payday ({formatDate(until)}) · {items.length} {items.length === 1 ? 'item' : 'items'}
          </p>
          <p className="text-[13px] text-ink-muted">
            Bank balance after: <span className={`font-semibold tabular ${after < 0 ? 'text-red-700' : 'text-ink-soft'}`}>{formatMoney(after, currency)}</span>
          </p>
        </div>
        <span className={`text-[14px] font-semibold tabular ${net < 0 ? 'text-ink' : 'text-brand-800'}`}>
          {net > 0 ? '+' : ''}
          {formatMoney(net, currency)}
        </span>
        <Icon name="chevron" size={16} className="shrink-0 text-ink-muted transition group-open:rotate-90" />
      </summary>
      <ul className="space-y-1.5 px-4 pb-3 pl-[52px]">
        {items.map((i) => (
          <li key={i.key} className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-ink-soft">
              {formatDate(i.date)} · {i.title}
              {i.waiting && <span className="ml-1 rounded-full bg-amber-50 px-1.5 text-[11px] font-semibold text-amber-900">waiting</span>}
            </span>
            <span className={`shrink-0 tabular ${i.delta < 0 ? 'text-ink' : 'text-brand-800'}`}>
              {i.delta > 0 ? '+' : ''}
              {formatMoney(i.delta, currency)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
