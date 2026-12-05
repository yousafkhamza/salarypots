import Dexie, { type EntityTable } from 'dexie';
import type {
  Account,
  AppSettings,
  MetaRow,
  PendingItem,
  Pot,
  Reconciliation,
  Recurring,
  SecretRow,
  Snapshot,
  Transaction,
} from './types';

/** Bump together with a new `this.version(n)` block and a migration in backup/migrate.ts. */
export const SCHEMA_VERSION = 1;

export class SalaryPotsDB extends Dexie {
  settings!: EntityTable<AppSettings, 'id'>;
  accounts!: EntityTable<Account, 'id'>;
  pots!: EntityTable<Pot, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  recurring!: EntityTable<Recurring, 'id'>;
  pending!: EntityTable<PendingItem, 'id'>;
  reconciliations!: EntityTable<Reconciliation, 'id'>;
  snapshots!: EntityTable<Snapshot, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;
  secrets!: EntityTable<SecretRow, 'id'>;

  constructor(name = 'salarypots') {
    super(name);
    this.version(1).stores({
      settings: 'id',
      accounts: 'id, order',
      pots: 'id, accountId, order',
      transactions: 'id, date, type, potId, fromPotId, toPotId, batchId, recurringId',
      recurring: 'id, active',
      pending: 'id, recurringId, status, dueDate',
      reconciliations: 'id, accountId, createdAt',
      snapshots: 'id, day',
      meta: 'key',
      secrets: 'id',
    });
    // Future migrations go here, e.g.:
    // this.version(2).stores({ ... }).upgrade((tx) => ...);
  }
}

export const db = new SalaryPotsDB();

/** Tables that hold user data: exported, snapshotted and watched for auto-backup. */
export const DATA_TABLES = [
  'settings',
  'accounts',
  'pots',
  'transactions',
  'recurring',
  'pending',
  'reconciliations',
] as const;
export type DataTableName = (typeof DATA_TABLES)[number];

export const newId = (): string => crypto.randomUUID();
