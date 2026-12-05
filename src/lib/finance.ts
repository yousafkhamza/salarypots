/** Small financial calculations shared by Home, Pots and Reconciliation. */
import { daysUntilNextPayday, monthsUntil } from './dates';

export interface SafeToSpend {
  perDay: number;
  days: number;
}

/** Daily pot balance ÷ days left until next payday (today included). */
export function safeToSpend(dailyBalance: number, today: string, payday: number): SafeToSpend {
  const days = daysUntilNextPayday(today, payday);
  const perDay = dailyBalance > 0 ? Math.floor(dailyBalance / days) : 0;
  return { perDay, days };
}

export type ReconcileStatus = 'matched' | 'more' | 'less';

export interface ReconcileResult {
  status: ReconcileStatus;
  /** actual − expected: positive means the bank has more than the app. */
  diff: number;
}

export function reconcile(expected: number, actual: number): ReconcileResult {
  const diff = actual - expected;
  if (diff === 0) return { status: 'matched', diff };
  return { status: diff > 0 ? 'more' : 'less', diff };
}

export interface GoalProgress {
  /** 0–1 */
  ratio: number;
  remaining: number;
  reached: boolean;
  monthsLeft: number | null;
  perMonthNeeded: number | null;
  onTrack: boolean | null;
}

/**
 * Goal maths for a pot. `monthlyContribution` is what the salary split puts in each
 * month; if a target date is set we compare it with what is needed per month.
 */
export function goalProgress(
  balance: number,
  target: number,
  today: string,
  goalDate: string | null | undefined,
  monthlyContribution: number,
): GoalProgress {
  const remaining = Math.max(0, target - balance);
  const ratio = target > 0 ? Math.min(1, Math.max(0, balance / target)) : 0;
  const reached = target > 0 && balance >= target;
  if (!goalDate || reached) {
    return { ratio, remaining, reached, monthsLeft: null, perMonthNeeded: null, onTrack: reached ? true : null };
  }
  const monthsLeft = monthsUntil(today, goalDate);
  const perMonthNeeded = Math.ceil(remaining / monthsLeft);
  return { ratio, remaining, reached, monthsLeft, perMonthNeeded, onTrack: monthlyContribution >= perMonthNeeded };
}

export interface RolloverRule {
  mode: 'carry' | 'sweep';
  targetPotId?: string | null;
}

/** Amount to sweep from a Daily pot at the end of a pay cycle (0 when carrying over). */
export function rolloverAmount(balance: number, rule: RolloverRule | null | undefined): number {
  if (!rule || rule.mode !== 'sweep' || !rule.targetPotId) return 0;
  return balance > 0 ? balance : 0;
}
