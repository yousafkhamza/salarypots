/** Date helpers working on local calendar dates as "YYYY-MM-DD" strings. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function parseISODate(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y: y ?? 1970, m: m ?? 1, d: d ?? 1 };
}

/** Days in month; `month` is 1–12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Builds a date, clamping the day to the month's last day (31st → 30th/28th/29th). */
export function clampedDate(year: number, month: number, day: number): string {
  const d = Math.min(Math.max(1, day), daysInMonth(year, month));
  return `${year}-${pad(month)}-${pad(d)}`;
}

/** "YYYY-MM" period key. */
export function periodOf(iso: string): string {
  return iso.slice(0, 7);
}

export function addMonthsToPeriod(period: string, months: number): string {
  const [y = 1970, m = 1] = period.split('-').map(Number);
  const index = y * 12 + (m - 1) + months;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  const pa = parseISODate(a);
  const pb = parseISODate(b);
  const ua = Date.UTC(pa.y, pa.m - 1, pa.d);
  const ub = Date.UTC(pb.y, pb.m - 1, pb.d);
  return Math.round((ub - ua) / 86_400_000);
}

/** The next payday strictly after today (payday today counts as received → next month). */
export function nextPayday(today: string, payday: number): string {
  const { y, m, d } = parseISODate(today);
  const thisMonth = clampedDate(y, m, payday);
  if (d < parseISODate(thisMonth).d) return thisMonth;
  const next = addMonthsToPeriod(periodOf(today), 1);
  const [ny = y, nm = m] = next.split('-').map(Number);
  return clampedDate(ny, nm, payday);
}

/** Most recent payday on or before today. */
export function lastPayday(today: string, payday: number): string {
  const { y, m, d } = parseISODate(today);
  const thisMonth = clampedDate(y, m, payday);
  if (d >= parseISODate(thisMonth).d) return thisMonth;
  const prev = addMonthsToPeriod(periodOf(today), -1);
  const [py = y, pm = m] = prev.split('-').map(Number);
  return clampedDate(py, pm, payday);
}

/** Days left in the pay cycle including today (never less than 1). */
export function daysUntilNextPayday(today: string, payday: number): number {
  return Math.max(1, daysBetween(today, nextPayday(today, payday)));
}

/** Whole months from today to target (ceil, minimum 1). */
export function monthsUntil(today: string, target: string): number {
  const a = parseISODate(today);
  const b = parseISODate(target);
  let months = (b.y - a.y) * 12 + (b.m - a.m);
  if (b.d > a.d) months += 1;
  return Math.max(1, months);
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  const { y, m, d } = parseISODate(iso);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts);
}

export function formatPeriod(period: string): string {
  const [y = 1970, m = 1] = period.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

export function relativeTime(ts: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const min = Math.round(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
