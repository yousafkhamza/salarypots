import type { SplitRule } from '../lib/split';
import type { RolloverRule } from '../lib/finance';

export interface AppSettings {
  id: 'app';
  homeCurrency: string;
  /** Day of month 1–31; later days clamp to the month's last day. */
  payday: number;
  /** Minor units in the salary account's currency. */
  salaryAmount: number;
  salaryAccountId: string | null;
  splitRules: SplitRule[];
  onboarded: boolean;
  createdAt: number;
  /** Rates the user typed in, keyed "AED>INR" (1 AED = rate INR). Transfers newer than these win. */
  manualRates?: ManualRates;
}

export type ManualRates = Record<string, { rate: number; date: string }>;

export interface Account {
  id: string;
  name: string;
  currency: string;
  order: number;
  createdAt: number;
}

export type PotKind = 'daily' | 'savings' | 'bills' | 'other';

export interface Pot {
  id: string;
  accountId: string;
  name: string;
  kind: PotKind;
  color: PotColor;
  order: number;
  goalAmount: number | null;
  goalDate: string | null;
  /** Only used for Daily pots: what happens to the leftover when salary arrives. */
  rollover: RolloverRule | null;
  createdAt: number;
}

export const POT_COLORS = ['teal', 'indigo', 'amber', 'rose', 'sky', 'violet', 'lime', 'slate'] as const;
export type PotColor = (typeof POT_COLORS)[number];

export type TxType = 'expense' | 'income' | 'adjustment' | 'transfer';
export type TxSource = 'manual' | 'salary' | 'recurring' | 'reconcile' | 'rollover';

export interface Transaction {
  id: string;
  type: TxType;
  /** Local date "YYYY-MM-DD". */
  date: string;
  createdAt: number;
  /** Positive minor units. For `adjustment` it is signed. For `transfer` it is the amount sent. */
  amount: number;
  potId: string | null;
  fromPotId: string | null;
  toPotId: string | null;
  /** Amount received in the destination currency (transfers). */
  toAmount: number | null;
  /** Major-unit rate: 1 FROM = rate TO (cross-currency transfers). */
  rate: number | null;
  note: string;
  source: TxSource;
  batchId: string | null;
  recurringId: string | null;
}

export type RecurringKind = 'expense' | 'income' | 'transfer' | 'salary';
export type RecurringMode = 'auto' | 'ask';

export interface Recurring {
  id: string;
  kind: RecurringKind;
  title: string;
  amount: number;
  potId: string | null;
  fromPotId: string | null;
  toPotId: string | null;
  /** Expected amount received for cross-currency transfers (editable on confirm). */
  toAmount: number | null;
  dayOfMonth: number;
  mode: RecurringMode;
  startDate: string;
  lastPeriod: string | null;
  /** 1 = active, 0 = paused (numbers so Dexie can index). */
  active: 0 | 1;
  createdAt: number;
}

export type PendingStatus = 'pending' | 'confirmed' | 'skipped';

export interface PendingItem {
  id: string;
  recurringId: string;
  period: string;
  dueDate: string;
  status: PendingStatus;
  createdAt: number;
}

export type ReconcileResolution = 'matched' | 'assigned' | 'expense' | 'ignored';

export interface Reconciliation {
  id: string;
  accountId: string;
  date: string;
  createdAt: number;
  expected: number;
  actual: number;
  diff: number;
  resolution: ReconcileResolution;
  potId: string | null;
}

export interface Snapshot {
  id: string;
  day: string;
  createdAt: number;
  payload: string;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export interface SecretRow {
  id: 'backupKey';
  key: CryptoKey;
  salt: string;
  iterations: number;
  createdAt: number;
}
