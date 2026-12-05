/** What recurring items will do to each bank account before the next payday. */
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Ledger } from '../../db/hooks';
import type { PendingItem, Recurring } from '../../db/types';
import { upcomingDueDates } from '../../lib/recurring';

export interface OutlookItem {
  key: string;
  title: string;
  date: string;
  /** Signed effect on the account, in the account's currency. */
  delta: number;
  /** Due already but still waiting for "Confirm" on Home. */
  waiting: boolean;
}

export interface RecurringData {
  recurring: Recurring[];
  pending: PendingItem[];
}

export function useRecurringData(): RecurringData | undefined {
  return useLiveQuery(async () => ({
    recurring: await db.recurring.toArray(),
    pending: await db.pending.where('status').equals('pending').toArray(),
  }), []);
}

/** Signed effect of one occurrence of `rec` on `accountId` (0 when it doesn't touch it). */
export function recurringDelta(rec: Recurring, accountId: string, ledger: Ledger): number {
  const accountOf = (potId: string | null) => (potId ? ledger.potById.get(potId)?.accountId : undefined);
  switch (rec.kind) {
    case 'expense':
      return accountOf(rec.potId) === accountId ? -rec.amount : 0;
    case 'income':
      return accountOf(rec.potId) === accountId ? rec.amount : 0;
    case 'transfer': {
      const from = accountOf(rec.fromPotId);
      const to = accountOf(rec.toPotId);
      if (from === to) return 0;
      if (from === accountId) return -rec.amount;
      if (to === accountId) return rec.toAmount ?? rec.amount;
      return 0;
    }
    default:
      return 0;
  }
}

/** Items affecting the account from today up to and including `until`, oldest first. */
export function accountOutlook(ledger: Ledger, data: RecurringData, accountId: string, today: string, until: string): OutlookItem[] {
  const byId = new Map(data.recurring.map((r) => [r.id, r]));
  const out: OutlookItem[] = [];
  for (const p of data.pending) {
    const rec = byId.get(p.recurringId);
    if (!rec) continue;
    const delta = recurringDelta(rec, accountId, ledger);
    if (delta !== 0) out.push({ key: p.id, title: rec.title, date: p.dueDate, delta, waiting: true });
  }
  for (const rec of data.recurring) {
    if (!rec.active) continue;
    const delta = recurringDelta(rec, accountId, ledger);
    if (delta === 0) continue;
    for (const date of upcomingDueDates(rec, today, until)) {
      out.push({ key: `${rec.id}:${date}`, title: rec.title, date, delta, waiting: false });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
