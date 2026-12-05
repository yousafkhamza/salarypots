import { useState } from 'react';
import type { Ledger } from '../db/hooks';
import { formatMoney } from '../lib/money';
import { POT_COLOR_CLASSES } from './potColors';
import { cx } from './ui/cx';

interface PotPickerProps {
  ledger: Ledger;
  value: string | null;
  onChange: (potId: string) => void;
  label: string;
  filter?: (potId: string) => boolean;
}

const chip = (active: boolean) =>
  cx(
    'flex shrink-0 flex-col items-start justify-center rounded-2xl border px-3 text-left transition',
    active ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-line bg-white',
  );

/**
 * Pick a pot. With several accounts it is two steps: the bank, then the pot in it,
 * so ten pots called "Main" never end up in one long row.
 */
export function PotPicker({ ledger, value, onChange, label, filter }: PotPickerProps) {
  const pots = ledger.pots.filter((p) => !filter || filter(p.id));
  const accounts = ledger.accounts.filter((a) => pots.some((p) => p.accountId === a.id));
  const valueAccount = value ? ledger.potById.get(value)?.accountId : undefined;
  const [browsing, setBrowsing] = useState<string | null>(null);
  const accountId = browsing ?? valueAccount ?? accounts[0]?.id ?? null;
  const multi = accounts.length > 1;
  const shown = multi ? pots.filter((p) => p.accountId === accountId) : pots;

  return (
    <div className="space-y-2.5">
      {multi && (
        <div>
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Bank account</p>
          <div role="radiogroup" aria-label={`${label}: bank account`} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {accounts.map((acc) => {
              const active = acc.id === accountId;
              return (
                <button
                  key={acc.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setBrowsing(acc.id);
                    const inAccount = pots.filter((p) => p.accountId === acc.id);
                    const first = inAccount.find((p) => p.kind === 'daily') ?? inAccount[0];
                    if (first && valueAccount !== acc.id) onChange(first.id);
                  }}
                  className={cx(
                    'inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition',
                    active ? 'bg-brand-700 text-white' : 'bg-white text-ink-soft ring-1 ring-line hover:ring-brand-200',
                  )}
                >
                  {acc.name}
                  <span className={cx('font-normal tabular', active ? 'text-brand-100' : 'text-ink-muted')}>
                    {formatMoney(ledger.accountBalance(acc.id), acc.currency, { trimZeroFraction: true })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div>
        {multi && <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Pot</p>}
        <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {shown.map((pot) => {
            const active = pot.id === value;
            return (
              <button key={pot.id} type="button" role="radio" aria-checked={active} onClick={() => onChange(pot.id)} className={cx(chip(active), 'min-h-[60px] w-full min-w-0')}>
                <span className="flex w-full min-w-0 items-center gap-1.5 text-[14px] font-semibold text-ink">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${POT_COLOR_CLASSES[pot.color].dot}`} aria-hidden="true" />
                  <span className="truncate">{pot.name}</span>
                </span>
                <span className="w-full truncate text-[12px] tabular text-ink-muted">{formatMoney(ledger.balances.get(pot.id) ?? 0, ledger.currencyOfPot(pot.id))}</span>
              </button>
            );
          })}
          {shown.length === 0 && <p className="col-span-full py-3 text-[14px] text-ink-muted">No pots here yet.</p>}
        </div>
      </div>
    </div>
  );
}
