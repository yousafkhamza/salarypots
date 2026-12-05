import { describe, expect, it } from 'vitest';
import { BackupFormatError, parsePayload, payloadCounts } from './schema';

const validPayload = () => ({
  app: 'salarypots',
  schemaVersion: 1,
  exportedAt: '2026-03-01T10:00:00.000Z',
  data: {
    settings: [
      {
        id: 'app',
        homeCurrency: 'AED',
        payday: 25,
        salaryAmount: 1000000,
        salaryAccountId: 'acc1',
        splitRules: [{ potId: 'pot1', mode: 'percent', value: 10000 }],
        onboarded: true,
        createdAt: 1,
      },
    ],
    accounts: [{ id: 'acc1', name: 'Emirates NBD', currency: 'AED', order: 0, createdAt: 1 }],
    pots: [
      {
        id: 'pot1',
        accountId: 'acc1',
        name: 'Daily spend',
        kind: 'daily',
        color: 'teal',
        order: 0,
        goalAmount: null,
        goalDate: null,
        rollover: { mode: 'carry', targetPotId: null },
        createdAt: 1,
      },
    ],
    transactions: [
      {
        id: 't1',
        type: 'expense',
        date: '2026-03-01',
        createdAt: 1,
        amount: 2500,
        potId: 'pot1',
        fromPotId: null,
        toPotId: null,
        toAmount: null,
        rate: null,
        note: 'Coffee',
        source: 'manual',
        batchId: null,
        recurringId: null,
      },
    ],
    recurring: [],
    pending: [],
    reconciliations: [],
  },
});

describe('import validation', () => {
  it('accepts a valid payload and counts rows', () => {
    const p = parsePayload(validPayload());
    expect(payloadCounts(p)).toEqual({ accounts: 1, pots: 1, transactions: 1, recurring: 0 });
  });

  it('rejects files from other apps', () => {
    expect(() => parsePayload({ hello: 1 })).toThrow(BackupFormatError);
    expect(() => parsePayload('nope')).toThrow(BackupFormatError);
  });

  it('rejects newer schema versions', () => {
    expect(() => parsePayload({ ...validPayload(), schemaVersion: 99 })).toThrow(/newer version/);
  });

  it('rejects float money and bad dates', () => {
    const p = validPayload();
    p.data.transactions[0]!.amount = 25.5;
    expect(() => parsePayload(p)).toThrow(BackupFormatError);
    const q = validPayload();
    q.data.transactions[0]!.date = '01/03/2026';
    expect(() => parsePayload(q)).toThrow(/transactions/);
  });

  it('rejects orphan pots', () => {
    const p = validPayload();
    p.data.pots[0]!.accountId = 'missing';
    expect(() => parsePayload(p)).toThrow(/missing account/);
  });

  it('rejects missing tables', () => {
    const p = validPayload() as { data: Record<string, unknown> };
    delete p.data.transactions;
    expect(() => parsePayload(p)).toThrow(BackupFormatError);
  });
});
