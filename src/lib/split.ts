/**
 * Salary split rules: fixed amounts come off first, percentages share the rest.
 * Anything not assigned (percentages under 100%, or only fixed amounts) goes to the
 * remainder pot (Daily spend), so the whole salary always lands somewhere.
 */

export type SplitMode = 'percent' | 'fixed';

export interface SplitRule {
  potId: string;
  mode: SplitMode;
  /** Basis points (10000 = 100%) for percent; minor units for fixed. */
  value: number;
}

export interface SplitAllocation {
  potId: string;
  amount: number;
}

export interface SplitValidation {
  ok: boolean;
  error?: string;
  fixedTotal: number;
  percentTotal: number;
  /** Minor units not covered by any rule; they go to the remainder pot. */
  unassigned: number;
}

export const FULL_PERCENT = 10_000;

export function validateSplit(salary: number, rules: SplitRule[]): SplitValidation {
  const fixedTotal = rules.filter((r) => r.mode === 'fixed').reduce((a, r) => a + r.value, 0);
  const percentTotal = rules.filter((r) => r.mode === 'percent').reduce((a, r) => a + r.value, 0);
  const remaining = Math.max(0, salary - fixedTotal);
  const percentAssigned = Math.floor((remaining * Math.min(percentTotal, FULL_PERCENT)) / FULL_PERCENT);
  const base = { fixedTotal, percentTotal, unassigned: Math.max(0, remaining - percentAssigned) };

  if (rules.length === 0) return { ok: false, error: 'Add at least one pot to the split.', ...base };
  if (rules.some((r) => r.value < 0 || !Number.isInteger(r.value))) {
    return { ok: false, error: 'Amounts must be positive.', ...base };
  }
  if (salary <= 0) return { ok: false, error: 'Enter your salary amount.', ...base };
  if (fixedTotal > salary) return { ok: false, error: 'Fixed amounts are more than your salary.', ...base };
  if (percentTotal > FULL_PERCENT) return { ok: false, error: 'Percentages add up to more than 100%.', ...base };
  return { ok: true, ...base };
}

/**
 * Splits a salary into exact integer amounts. Rounding and unassigned leftovers go to
 * `remainderPotId` (the Daily pot), added if it has no rule, else to the last rule,
 * so the allocations always sum to the salary exactly.
 */
export function computeSplit(salary: number, rules: SplitRule[], remainderPotId?: string | null): SplitAllocation[] {
  if (rules.length === 0) return [];
  const fixedTotal = rules.filter((r) => r.mode === 'fixed').reduce((a, r) => a + r.value, 0);
  const remaining = Math.max(0, salary - fixedTotal);
  const allocations = rules.map((r) => ({
    potId: r.potId,
    amount: r.mode === 'fixed' ? r.value : Math.floor((remaining * r.value) / FULL_PERCENT),
  }));
  const allocated = allocations.reduce((a, x) => a + x.amount, 0);
  const leftover = salary - allocated;
  if (leftover !== 0) {
    let target = allocations.find((a) => a.potId === remainderPotId);
    if (!target && remainderPotId && leftover > 0) {
      target = { potId: remainderPotId, amount: 0 };
      allocations.push(target);
    }
    target ??= allocations[allocations.length - 1];
    if (target) target.amount += leftover;
  }
  return allocations;
}

/** Only rules with a value count; zero rows are ignored. */
export function activeRules(rules: SplitRule[]): SplitRule[] {
  return rules.filter((r) => r.value > 0);
}

/** Converts basis points to a display string like "12.5". */
export function bpToPercentText(bp: number): string {
  return (bp / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/** Parses "12.5" → 1250 basis points. */
export function percentTextToBp(text: string): number | null {
  const cleaned = text.trim().replace('%', '');
  if (!/^\d*(\.\d{0,2})?$/.test(cleaned) || cleaned === '' || cleaned === '.') return null;
  const [whole = '0', frac = ''] = cleaned.split('.');
  return Number(whole || '0') * 100 + Number(frac.padEnd(2, '0'));
}
