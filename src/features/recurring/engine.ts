/** Turns due recurring items into transactions (auto) or pending cards (ask first). */
import { db, newId } from '../../db/db';
import type { PendingItem, Recurring, Transaction } from '../../db/types';
import { effectiveRate } from '../../lib/money';
import { dueOccurrences } from '../../lib/recurring';

async function buildTransaction(rec: Recurring, date: string, amount: number, toAmount: number | null): Promise<Transaction | null> {
  const base = {
    id: newId(),
    date,
    createdAt: Date.now(),
    amount,
    potId: null,
    fromPotId: null,
    toPotId: null,
    toAmount: null,
    rate: null,
    note: rec.title,
    source: 'recurring' as const,
    batchId: null,
    recurringId: rec.id,
  };
  if (rec.kind === 'expense' || rec.kind === 'income') {
    if (!rec.potId || !(await db.pots.get(rec.potId))) return null;
    return { ...base, type: rec.kind, potId: rec.potId };
  }
  if (rec.kind === 'transfer') {
    if (!rec.fromPotId || !rec.toPotId) return null;
    const [from, to] = await Promise.all([db.pots.get(rec.fromPotId), db.pots.get(rec.toPotId)]);
    if (!from || !to) return null;
    const [fa, ta] = await Promise.all([db.accounts.get(from.accountId), db.accounts.get(to.accountId)]);
    const cross = !!fa && !!ta && fa.currency !== ta.currency;
    const received = cross ? (toAmount ?? 0) : amount;
    return {
      ...base,
      type: 'transfer',
      fromPotId: rec.fromPotId,
      toPotId: rec.toPotId,
      toAmount: received,
      rate: cross && fa && ta ? effectiveRate(amount, fa.currency, received, ta.currency) : null,
    };
  }
  return null;
}

export interface GenerateResult {
  added: number;
  queued: number;
}

/** Idempotent: safe to call on every app open. */
export async function generateDueRecurring(today: string): Promise<GenerateResult> {
  const result: GenerateResult = { added: 0, queued: 0 };
  await db.transaction('rw', [db.recurring, db.pending, db.transactions, db.pots, db.accounts], async () => {
    const items = await db.recurring.where('active').equals(1).toArray();
    for (const rec of items) {
      const occurrences = dueOccurrences(rec, today);
      if (occurrences.length === 0) continue;
      for (const occ of occurrences) {
        const auto = rec.mode === 'auto' && rec.kind !== 'salary';
        if (auto) {
          const tx = await buildTransaction(rec, occ.dueDate, rec.amount, rec.toAmount);
          if (tx) {
            await db.transactions.add(tx);
            result.added++;
          }
          continue;
        }
        const exists = await db.pending
          .where('recurringId')
          .equals(rec.id)
          .filter((p) => p.period === occ.period)
          .count();
        if (exists === 0) {
          const item: PendingItem = {
            id: newId(),
            recurringId: rec.id,
            period: occ.period,
            dueDate: occ.dueDate,
            status: 'pending',
            createdAt: Date.now(),
          };
          await db.pending.add(item);
          result.queued++;
        }
      }
      const last = occurrences[occurrences.length - 1];
      if (last) await db.recurring.update(rec.id, { lastPeriod: last.period });
    }
  });
  return result;
}

export interface ConfirmOverrides {
  amount?: number;
  toAmount?: number | null;
  date?: string;
}

/** Confirms an ask-first expense/transfer. Salary items are confirmed by the salary screen. */
export async function confirmPending(pendingId: string, overrides: ConfirmOverrides = {}): Promise<boolean> {
  return db.transaction('rw', [db.recurring, db.pending, db.transactions, db.pots, db.accounts], async () => {
    const item = await db.pending.get(pendingId);
    if (!item || item.status !== 'pending') return false;
    const rec = await db.recurring.get(item.recurringId);
    if (!rec) {
      await db.pending.delete(pendingId);
      return false;
    }
    const tx = await buildTransaction(
      rec,
      overrides.date ?? item.dueDate,
      overrides.amount ?? rec.amount,
      overrides.toAmount !== undefined ? overrides.toAmount : rec.toAmount,
    );
    if (!tx) return false;
    await db.transactions.add(tx);
    await db.pending.update(pendingId, { status: 'confirmed' });
    return true;
  });
}

export async function markPending(pendingId: string, status: PendingItem['status']): Promise<void> {
  await db.pending.update(pendingId, { status });
}

/** Removes finished pending items older than 90 days to keep the table small. */
export async function prunePending(): Promise<void> {
  const cutoff = Date.now() - 90 * 86_400_000;
  await db.pending.filter((p) => p.status !== 'pending' && p.createdAt < cutoff).delete();
}
