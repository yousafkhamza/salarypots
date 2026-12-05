/** Works out which monthly recurring occurrences are due. */
import { addMonthsToPeriod, clampedDate, periodOf } from './dates';

export interface RecurringSchedule {
  dayOfMonth: number;
  startDate: string;
  /** Last "YYYY-MM" period already generated (added, queued or skipped). */
  lastPeriod: string | null;
}

export interface Occurrence {
  period: string;
  dueDate: string;
}

/** Hard cap so a long-unopened app does not flood the user. */
export const MAX_CATCH_UP = 12;

export function dueDateFor(period: string, dayOfMonth: number): string {
  const [y = 1970, m = 1] = period.split('-').map(Number);
  return clampedDate(y, m, dayOfMonth);
}

/** All occurrences after `lastPeriod` whose due date is on or before today and not before startDate. */
export function dueOccurrences(schedule: RecurringSchedule, today: string): Occurrence[] {
  const first = schedule.lastPeriod
    ? addMonthsToPeriod(schedule.lastPeriod, 1)
    : periodOf(schedule.startDate);
  const out: Occurrence[] = [];
  const todayPeriod = periodOf(today);
  for (let p = first; p <= todayPeriod; p = addMonthsToPeriod(p, 1)) {
    const dueDate = dueDateFor(p, schedule.dayOfMonth);
    if (dueDate > today) break;
    if (dueDate >= schedule.startDate) out.push({ period: p, dueDate });
  }
  return out.slice(-MAX_CATCH_UP);
}

/** Due dates from today up to and including `until`, after what is already generated. */
export function upcomingDueDates(schedule: RecurringSchedule, today: string, until: string): string[] {
  const out: string[] = [];
  let s = schedule;
  for (let i = 0; i < 24; i++) {
    const due = nextDueDate(s, today);
    if (due > until) break;
    out.push(due);
    s = { ...s, lastPeriod: periodOf(due) };
  }
  return out;
}

/** Next due date on or after today (for display). */
export function nextDueDate(schedule: RecurringSchedule, today: string): string {
  let p = schedule.lastPeriod ? addMonthsToPeriod(schedule.lastPeriod, 1) : periodOf(schedule.startDate);
  if (p < periodOf(today)) p = periodOf(today);
  let due = dueDateFor(p, schedule.dayOfMonth);
  while (due < today || due < schedule.startDate) {
    p = addMonthsToPeriod(p, 1);
    due = dueDateFor(p, schedule.dayOfMonth);
  }
  return due;
}
