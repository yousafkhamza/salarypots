import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import type { Recurring } from '../../db/types';
import { confirmPending, generateDueRecurring } from './engine';

const rec = (r: Partial<Recurring>): Recurring => ({
  id: 'r1',
  kind: 'expense',
  title: 'Netflix',
  amount: 3900,
  potId: 'bills',
  fromPotId: null,
  toPotId: null,
  toAmount: null,
  dayOfMonth: 31,
  mode: 'auto',
  startDate: '2026-01-01',
  lastPeriod: null,
  active: 1,
  createdAt: 0,
  ...r,
});

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.accounts.bulkAdd([
    { id: 'aed', name: 'ENBD', currency: 'AED', order: 0, createdAt: 0 },
    { id: 'inr', name: 'SBI', currency: 'INR', order: 1, createdAt: 0 },
  ]);
  const pot = { kind: 'other' as const, color: 'teal' as const, order: 0, goalAmount: null, goalDate: null, rollover: null, createdAt: 0 };
  await db.pots.bulkAdd([
    { ...pot, id: 'bills', accountId: 'aed', name: 'Bills' },
    { ...pot, id: 'send', accountId: 'aed', name: 'Send home' },
    { ...pot, id: 'home', accountId: 'inr', name: 'Family' },
  ]);
});

describe('recurring engine', () => {
  it('auto-adds due items once, clamping the 31st, and is idempotent', async () => {
    await db.recurring.add(rec({}));
    expect(await generateDueRecurring('2026-03-15')).toEqual({ added: 2, queued: 0 });
    const dates = (await db.transactions.toArray()).map((t) => t.date).sort();
    expect(dates).toEqual(['2026-01-31', '2026-02-28']);
    expect(await generateDueRecurring('2026-03-20')).toEqual({ added: 0, queued: 0 });
    expect((await db.recurring.get('r1'))?.lastPeriod).toBe('2026-02');
  });

  it('queues ask-first items and confirms a cross-currency transfer with the received amount', async () => {
    await db.recurring.add(
      rec({ kind: 'transfer', mode: 'ask', potId: null, fromPotId: 'send', toPotId: 'home', amount: 100000, toAmount: 2270000, dayOfMonth: 1, startDate: '2026-03-01' }),
    );
    expect(await generateDueRecurring('2026-03-02')).toEqual({ added: 0, queued: 1 });
    expect(await generateDueRecurring('2026-03-03')).toEqual({ added: 0, queued: 0 });
    const [pending] = await db.pending.toArray();
    expect(pending?.status).toBe('pending');
    expect(await confirmPending(pending!.id, { toAmount: 2280000 })).toBe(true);
    const [tx] = await db.transactions.toArray();
    expect(tx?.type).toBe('transfer');
    expect(tx?.toAmount).toBe(2280000);
    expect(tx?.rate).toBeCloseTo(22.8, 6);
    expect((await db.pending.get(pending!.id))?.status).toBe('confirmed');
    expect(await confirmPending(pending!.id)).toBe(false);
  });

  it('always asks for salary items, even in auto mode', async () => {
    await db.recurring.add(rec({ kind: 'salary', mode: 'auto', potId: null, dayOfMonth: 25, startDate: '2026-03-01' }));
    expect(await generateDueRecurring('2026-03-25')).toEqual({ added: 0, queued: 1 });
  });

  it('ignores paused items', async () => {
    await db.recurring.add(rec({ active: 0 }));
    expect(await generateDueRecurring('2026-06-30')).toEqual({ added: 0, queued: 0 });
  });
});
