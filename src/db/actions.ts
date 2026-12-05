/** All writes go through here so each one is a single atomic Dexie transaction. */
import { computeBalances } from '../lib/balances';
import { todayISO } from '../lib/dates';
import { effectiveRate } from '../lib/money';
import type { SplitAllocation, SplitRule } from '../lib/split';
import { db, newId } from './db';
import type {
  Account,
  AppSettings,
  Pot,
  PotColor,
  PotKind,
  ReconcileResolution,
  Transaction,
  TxSource,
} from './types';

export function defaultSettings(): AppSettings {
  return {
    id: 'app',
    homeCurrency: 'AED',
    payday: 25,
    salaryAmount: 0,
    salaryAccountId: null,
    splitRules: [],
    onboarded: false,
    createdAt: Date.now(),
  };
}

export async function getSettings(): Promise<AppSettings> {
  return (await db.settings.get('app')) ?? defaultSettings();
}

export async function updateSettings(patch: Partial<Omit<AppSettings, 'id'>>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: 'app' });
}

function baseTx(partial: Partial<Transaction> & Pick<Transaction, 'type' | 'amount'>): Transaction {
  return {
    id: newId(),
    date: todayISO(),
    createdAt: Date.now(),
    potId: null,
    fromPotId: null,
    toPotId: null,
    toAmount: null,
    rate: null,
    note: '',
    source: 'manual',
    batchId: null,
    recurringId: null,
    ...partial,
  };
}

/* ---------- onboarding ---------- */

export interface OnboardingAccount {
  id: string;
  name: string;
  currency: string;
}

export interface OnboardingPot {
  id: string;
  accountId: string;
  name: string;
  kind: PotKind;
  color: PotColor;
}

export interface OnboardingInput {
  homeCurrency: string;
  accounts: OnboardingAccount[];
  pots: OnboardingPot[];
  payday: number;
  salaryAmount: number;
  salaryAccountId: string;
  splitRules: SplitRule[];
  /** Money already in each account when the user starts, recorded as income. */
  openingBalances?: { potId: string; amount: number }[];
}

export async function completeOnboarding(input: OnboardingInput): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', [db.settings, db.accounts, db.pots, db.transactions], async () => {
    const openings = (input.openingBalances ?? []).filter((o) => o.amount > 0);
    if (openings.length > 0) {
      await db.transactions.bulkAdd(openings.map((o) => baseTx({ type: 'income', amount: o.amount, potId: o.potId, note: 'Opening balance' })));
    }
    await db.accounts.bulkPut(
      input.accounts.map((a, i): Account => ({ id: a.id, name: a.name, currency: a.currency, order: i, createdAt: now })),
    );
    await db.pots.bulkPut(
      input.pots.map(
        (p, i): Pot => ({
          id: p.id,
          accountId: p.accountId,
          name: p.name,
          kind: p.kind,
          color: p.color,
          order: i,
          goalAmount: null,
          goalDate: null,
          rollover: p.kind === 'daily' ? { mode: 'carry', targetPotId: null } : null,
          createdAt: now,
        }),
      ),
    );
    await db.settings.put({
      ...defaultSettings(),
      homeCurrency: input.homeCurrency,
      payday: input.payday,
      salaryAmount: input.salaryAmount,
      salaryAccountId: input.salaryAccountId,
      splitRules: input.splitRules,
      onboarded: true,
      createdAt: now,
    });
  });
}

/* ---------- transactions ---------- */

export interface ExpenseInput {
  potId: string;
  amount: number;
  date?: string;
  note?: string;
  source?: TxSource;
  recurringId?: string | null;
}

export async function addExpense(input: ExpenseInput): Promise<Transaction> {
  const tx = baseTx({
    type: 'expense',
    amount: input.amount,
    potId: input.potId,
    date: input.date ?? todayISO(),
    note: input.note?.trim() ?? '',
    source: input.source ?? 'manual',
    recurringId: input.recurringId ?? null,
  });
  await db.transactions.add(tx);
  return tx;
}

export async function addIncome(potId: string, amount: number, date: string, note: string): Promise<Transaction> {
  const tx = baseTx({ type: 'income', amount, potId, date, note: note.trim() });
  await db.transactions.add(tx);
  return tx;
}

export interface TransferInput {
  fromPotId: string;
  toPotId: string;
  amount: number;
  /** Amount received; omit for same-currency transfers. */
  toAmount?: number | null;
  date?: string;
  note?: string;
  source?: TxSource;
  recurringId?: string | null;
  batchId?: string | null;
}

export async function addTransfer(input: TransferInput): Promise<Transaction> {
  const [from, to] = await Promise.all([db.pots.get(input.fromPotId), db.pots.get(input.toPotId)]);
  if (!from || !to) throw new Error('Pot not found');
  const [fromAcc, toAcc] = await Promise.all([db.accounts.get(from.accountId), db.accounts.get(to.accountId)]);
  const crossCurrency = !!fromAcc && !!toAcc && fromAcc.currency !== toAcc.currency;
  const toAmount = crossCurrency ? (input.toAmount ?? 0) : input.amount;
  const tx = baseTx({
    type: 'transfer',
    amount: input.amount,
    fromPotId: input.fromPotId,
    toPotId: input.toPotId,
    toAmount,
    rate: crossCurrency && fromAcc && toAcc ? effectiveRate(input.amount, fromAcc.currency, toAmount, toAcc.currency) : null,
    date: input.date ?? todayISO(),
    note: input.note?.trim() ?? '',
    source: input.source ?? 'manual',
    recurringId: input.recurringId ?? null,
    batchId: input.batchId ?? null,
  });
  await db.transactions.add(tx);
  return tx;
}

export async function updateTransaction(id: string, patch: Partial<Omit<Transaction, 'id'>>): Promise<void> {
  const existing = await db.transactions.get(id);
  if (!existing) return;
  const next = { ...existing, ...patch };
  if (next.type === 'transfer' && next.fromPotId && next.toPotId && next.toAmount !== null) {
    const [from, to] = await Promise.all([db.pots.get(next.fromPotId), db.pots.get(next.toPotId)]);
    const [fa, ta] = await Promise.all([
      from ? db.accounts.get(from.accountId) : undefined,
      to ? db.accounts.get(to.accountId) : undefined,
    ]);
    next.rate = fa && ta && fa.currency !== ta.currency ? effectiveRate(next.amount, fa.currency, next.toAmount, ta.currency) : null;
    if (fa && ta && fa.currency === ta.currency) next.toAmount = next.amount;
  }
  await db.transactions.put(next);
}

export async function deleteTransaction(id: string): Promise<Transaction | undefined> {
  const tx = await db.transactions.get(id);
  if (tx) await db.transactions.delete(id);
  return tx;
}

export async function restoreTransaction(tx: Transaction): Promise<void> {
  await db.transactions.put(tx);
}

/* ---------- salary ---------- */

export interface SweepInput {
  fromPotId: string;
  toPotId: string;
  amount: number;
}

export interface SalaryInput {
  date: string;
  allocations: SplitAllocation[];
  sweeps: SweepInput[];
  recurringId?: string | null;
}

/** Records the pay-cycle rollover sweeps and the salary split in one batch. */
export async function receiveSalary(input: SalaryInput): Promise<string> {
  const batchId = newId();
  await db.transaction('rw', db.transactions, async () => {
    const rows: Transaction[] = [];
    for (const s of input.sweeps) {
      if (s.amount <= 0) continue;
      rows.push(
        baseTx({
          type: 'transfer',
          amount: s.amount,
          toAmount: s.amount,
          fromPotId: s.fromPotId,
          toPotId: s.toPotId,
          date: input.date,
          note: 'Leftover swept at end of pay cycle',
          source: 'rollover',
          batchId,
        }),
      );
    }
    for (const a of input.allocations) {
      if (a.amount <= 0) continue;
      rows.push(
        baseTx({
          type: 'income',
          amount: a.amount,
          potId: a.potId,
          date: input.date,
          note: 'Salary',
          source: 'salary',
          batchId,
          recurringId: input.recurringId ?? null,
        }),
      );
    }
    await db.transactions.bulkAdd(rows);
  });
  return batchId;
}

export async function deleteBatch(batchId: string): Promise<Transaction[]> {
  const rows = await db.transactions.where('batchId').equals(batchId).toArray();
  await db.transactions.bulkDelete(rows.map((r) => r.id));
  return rows;
}

/* ---------- reconciliation ---------- */

export interface ReconcileInput {
  accountId: string;
  expected: number;
  actual: number;
  resolution: ReconcileResolution;
  potId?: string | null;
}

export async function recordReconciliation(input: ReconcileInput): Promise<void> {
  const diff = input.actual - input.expected;
  const date = todayISO();
  await db.transaction('rw', db.reconciliations, db.transactions, async () => {
    if (diff !== 0 && input.potId && input.resolution === 'assigned') {
      await db.transactions.add(
        baseTx({ type: 'adjustment', amount: diff, potId: input.potId, date, note: 'Balance check adjustment', source: 'reconcile' }),
      );
    }
    if (diff < 0 && input.potId && input.resolution === 'expense') {
      await db.transactions.add(
        baseTx({ type: 'expense', amount: -diff, potId: input.potId, date, note: 'Missed expense (balance check)', source: 'reconcile' }),
      );
    }
    await db.reconciliations.add({
      id: newId(),
      accountId: input.accountId,
      date,
      createdAt: Date.now(),
      expected: input.expected,
      actual: input.actual,
      diff,
      resolution: input.resolution,
      potId: input.potId ?? null,
    });
  });
}

/* ---------- accounts & pots ---------- */

export async function saveAccount(account: Pick<Account, 'name' | 'currency'> & { id?: string }): Promise<string> {
  const existing = account.id ? await db.accounts.get(account.id) : undefined;
  const id = existing?.id ?? newId();
  const order = existing?.order ?? (await db.accounts.count());
  await db.accounts.put({
    id,
    name: account.name.trim(),
    currency: account.currency,
    order,
    createdAt: existing?.createdAt ?? Date.now(),
  });
  return id;
}

export type PotInput = Pick<Pot, 'accountId' | 'name' | 'kind' | 'color'> &
  Partial<Pick<Pot, 'goalAmount' | 'goalDate' | 'rollover'>> & { id?: string };

export async function savePot(input: PotInput): Promise<string> {
  const existing = input.id ? await db.pots.get(input.id) : undefined;
  const id = existing?.id ?? newId();
  // Pots are sorted by one global order, so a new pot goes after every existing one.
  const last = await db.pots.orderBy('order').last();
  const order = existing?.order ?? (last ? last.order + 1 : 0);
  await db.pots.put({
    id,
    accountId: input.accountId,
    name: input.name.trim(),
    kind: input.kind,
    color: input.color,
    order,
    goalAmount: input.goalAmount !== undefined ? input.goalAmount : (existing?.goalAmount ?? null),
    goalDate: input.goalDate !== undefined ? input.goalDate : (existing?.goalDate ?? null),
    rollover:
      input.rollover !== undefined
        ? input.rollover
        : (existing?.rollover ?? (input.kind === 'daily' ? { mode: 'carry', targetPotId: null } : null)),
    createdAt: existing?.createdAt ?? Date.now(),
  });
  return id;
}

export type DeleteBlocker = 'has-balance' | 'has-history' | 'in-split' | 'last-pot';

/** Pots can be deleted only when they hold no money and have no history. */
export async function potDeleteBlocker(potId: string): Promise<DeleteBlocker | null> {
  const pot = await db.pots.get(potId);
  if (!pot) return null;
  const siblings = await db.pots.where('accountId').equals(pot.accountId).count();
  if (siblings <= 1) return 'last-pot';
  const settings = await getSettings();
  if (settings.splitRules.some((r) => r.potId === potId)) return 'in-split';
  const related = await db.transactions
    .filter((t) => t.potId === potId || t.fromPotId === potId || t.toPotId === potId)
    .toArray();
  if ((computeBalances(related).get(potId) ?? 0) !== 0) return 'has-balance';
  if (related.length > 0) return 'has-history';
  return null;
}

export async function deletePot(potId: string): Promise<void> {
  await db.transaction('rw', db.pots, db.recurring, async () => {
    await db.pots.delete(potId);
    const linked = await db.recurring
      .filter((r) => r.potId === potId || r.fromPotId === potId || r.toPotId === potId)
      .toArray();
    await db.recurring.bulkDelete(linked.map((r) => r.id));
  });
}

export async function deleteAccount(accountId: string): Promise<boolean> {
  const pots = await db.pots.where('accountId').equals(accountId).toArray();
  const potIds = new Set(pots.map((p) => p.id));
  const used = await db.transactions
    .filter((t) => potIds.has(t.potId ?? '') || potIds.has(t.fromPotId ?? '') || potIds.has(t.toPotId ?? ''))
    .count();
  const settings = await getSettings();
  if (used > 0 || settings.salaryAccountId === accountId) return false;
  await db.transaction('rw', db.accounts, db.pots, db.reconciliations, async () => {
    await db.pots.bulkDelete([...potIds]);
    await db.reconciliations.where('accountId').equals(accountId).delete();
    await db.accounts.delete(accountId);
  });
  return true;
}

/** Wipes every user table (used before restore and by "Erase all data"). */
export async function eraseAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.settings, db.accounts, db.pots, db.transactions, db.recurring, db.pending, db.reconciliations],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.accounts.clear(),
        db.pots.clear(),
        db.transactions.clear(),
        db.recurring.clear(),
        db.pending.clear(),
        db.reconciliations.clear(),
      ]);
    },
  );
}
