import { useState } from 'react';
import { PotDot } from '../../components/PotDot';
import { cx } from '../../components/ui/cx';
import type { PotColor } from '../../db/types';
import { formatMoney, parseMoney, toInputString } from '../../lib/money';
import { activeRules, bpToPercentText, computeSplit, percentTextToBp, validateSplit, type SplitMode, type SplitRule } from '../../lib/split';

export interface SplitPot {
  id: string;
  name: string;
  color: PotColor;
  kind: string;
  /** Shown under the pot name when the split spans several accounts. */
  accountName?: string;
}

interface SplitEditorProps {
  pots: SplitPot[];
  currency: string;
  salary: number;
  rules: SplitRule[];
  onChange: (rules: SplitRule[]) => void;
}

function ruleText(rule: SplitRule | undefined, currency: string): string {
  if (!rule || rule.value === 0) return '';
  return rule.mode === 'percent' ? bpToPercentText(rule.value) : toInputString(rule.value, currency);
}

export function SplitEditor({ pots, currency, salary, rules, onChange }: SplitEditorProps) {
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(pots.map((p) => [p.id, ruleText(rules.find((r) => r.potId === p.id), currency)])),
  );
  const ruleFor = (potId: string): SplitRule => rules.find((r) => r.potId === potId) ?? { potId, mode: 'percent', value: 0 };

  const update = (potId: string, patch: Partial<SplitRule>) => {
    const existing = ruleFor(potId);
    const next = { ...existing, ...patch };
    const others = rules.filter((r) => r.potId !== potId);
    const ordered = pots.map((p) => (p.id === potId ? next : others.find((r) => r.potId === p.id))).filter(Boolean) as SplitRule[];
    onChange(ordered);
  };

  const setText = (potId: string, mode: SplitMode, text: string) => {
    setTexts((t) => ({ ...t, [potId]: text }));
    const value = text.trim() === '' ? 0 : mode === 'percent' ? percentTextToBp(text) : parseMoney(text, currency);
    if (value !== null && value >= 0) update(potId, { value });
  };

  const active = activeRules(rules);
  const validation = validateSplit(salary, active);
  const daily = pots.find((p) => p.kind === 'daily');
  const preview = validation.ok ? computeSplit(salary, active, daily?.id) : [];
  const multiAccount = new Set(pots.map((p) => p.accountName)).size > 1;
  const leftoverPot = daily ?? pots.find((p) => p.id === active[active.length - 1]?.potId);

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {pots.map((pot) => {
          const rule = ruleFor(pot.id);
          const amount = preview.find((a) => a.potId === pot.id)?.amount;
          const inputId = `split-${pot.id}`;
          return (
            <li key={pot.id} className="rounded-2xl border border-line bg-white p-3">
              <div className="flex items-center gap-2">
                <PotDot color={pot.color} />
                <label htmlFor={inputId} className="min-w-0 flex-1 text-[15px] font-medium text-ink">
                  <span className="block truncate">{pot.name}</span>
                  {multiAccount && pot.accountName && <span className="block truncate text-[12px] font-normal text-ink-muted">{pot.accountName}</span>}
                </label>
                <div className="flex rounded-lg bg-line/60 p-0.5" role="radiogroup" aria-label={`${pot.name} split type`}>
                  {(['percent', 'fixed'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={rule.mode === mode}
                      onClick={() => {
                        setTexts((t) => ({ ...t, [pot.id]: '' }));
                        update(pot.id, { mode, value: 0 });
                      }}
                      className={cx(
                        'min-h-9 min-w-11 rounded-md px-2 text-[13px] font-semibold',
                        rule.mode === mode ? 'bg-white text-ink shadow-sm' : 'text-ink-muted',
                      )}
                    >
                      {mode === 'percent' ? '%' : 'Amount'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="relative w-36">
                  <input
                    id={inputId}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={texts[pot.id] ?? ''}
                    onChange={(e) => setText(pot.id, rule.mode, e.target.value)}
                    className="block min-h-11 w-full rounded-xl border border-line bg-white px-3 pr-10 text-[16px] tabular focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-muted">
                    {rule.mode === 'percent' ? '%' : currency}
                  </span>
                </div>
                <span className="flex-1 text-right text-sm tabular text-ink-muted">
                  {amount !== undefined ? formatMoney(amount, currency) : ''}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <div
        className={cx(
          'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm',
          validation.ok ? 'bg-brand-50 text-brand-900' : 'bg-amber-50 text-amber-900',
        )}
        role="status"
      >
        <span>
          {!validation.ok
            ? validation.error
            : validation.unassigned > 0
              ? `${formatMoney(validation.unassigned, currency)} not assigned → goes to ${leftoverPot?.name ?? 'the last pot'}`
              : 'Your whole salary is assigned ✓'}
        </span>
        <span className="font-semibold tabular">
          {validation.percentTotal > 0 && `${bpToPercentText(validation.percentTotal)}%`}
          {validation.percentTotal > 0 && validation.fixedTotal > 0 && ' + '}
          {validation.fixedTotal > 0 && formatMoney(validation.fixedTotal, currency)}
        </span>
      </div>
      <p className="text-[13px] text-ink-muted">
        Tap <strong>%</strong> for a share or <strong>Amount</strong> for a fixed sum. Fixed amounts come off first; percentages share what’s left
        {daily ? `, and anything left over goes to ${daily.name}.` : '.'}
      </p>
    </div>
  );
}
