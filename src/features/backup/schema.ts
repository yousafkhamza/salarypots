/** Zod schema for backup payloads, plus schema-version migration. */
import { z } from 'zod';
import { SCHEMA_VERSION } from '../../db/db';

const id = z.string().min(1).max(100);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const period = z.string().regex(/^\d{4}-\d{2}$/);
const minor = z.number().int().refine(Number.isSafeInteger);
const nullableId = id.nullable();

const splitRule = z.object({ potId: id, mode: z.enum(['percent', 'fixed']), value: minor.nonnegative() });

export const settingsSchema = z.object({
  id: z.literal('app'),
  homeCurrency: z.string().length(3),
  payday: z.number().int().min(1).max(31),
  salaryAmount: minor.nonnegative(),
  salaryAccountId: nullableId,
  splitRules: z.array(splitRule),
  onboarded: z.boolean(),
  createdAt: z.number(),
  manualRates: z.record(z.string().regex(/^[A-Z]{3}>[A-Z]{3}$/), z.object({ rate: z.number().positive(), date: isoDate })).optional(),
});

export const accountSchema = z.object({
  id,
  name: z.string().min(1).max(80),
  currency: z.string().length(3),
  order: z.number(),
  createdAt: z.number(),
});

export const potSchema = z.object({
  id,
  accountId: id,
  name: z.string().min(1).max(80),
  kind: z.enum(['daily', 'savings', 'bills', 'other']),
  color: z.enum(['teal', 'indigo', 'amber', 'rose', 'sky', 'violet', 'lime', 'slate']),
  order: z.number(),
  goalAmount: minor.nullable(),
  goalDate: isoDate.nullable(),
  rollover: z.object({ mode: z.enum(['carry', 'sweep']), targetPotId: nullableId.optional() }).nullable(),
  createdAt: z.number(),
});

export const transactionSchema = z.object({
  id,
  type: z.enum(['expense', 'income', 'adjustment', 'transfer']),
  date: isoDate,
  createdAt: z.number(),
  amount: minor,
  potId: nullableId,
  fromPotId: nullableId,
  toPotId: nullableId,
  toAmount: minor.nullable(),
  rate: z.number().nullable(),
  note: z.string().max(500),
  source: z.enum(['manual', 'salary', 'recurring', 'reconcile', 'rollover']),
  batchId: nullableId,
  recurringId: nullableId,
});

export const recurringSchema = z.object({
  id,
  kind: z.enum(['expense', 'income', 'transfer', 'salary']),
  title: z.string().min(1).max(80),
  amount: minor.nonnegative(),
  potId: nullableId,
  fromPotId: nullableId,
  toPotId: nullableId,
  toAmount: minor.nullable(),
  dayOfMonth: z.number().int().min(1).max(31),
  mode: z.enum(['auto', 'ask']),
  startDate: isoDate,
  lastPeriod: period.nullable(),
  active: z.union([z.literal(0), z.literal(1)]),
  createdAt: z.number(),
});

export const pendingSchema = z.object({
  id,
  recurringId: id,
  period,
  dueDate: isoDate,
  status: z.enum(['pending', 'confirmed', 'skipped']),
  createdAt: z.number(),
});

export const reconciliationSchema = z.object({
  id,
  accountId: id,
  date: isoDate,
  createdAt: z.number(),
  expected: minor,
  actual: minor,
  diff: minor,
  resolution: z.enum(['matched', 'assigned', 'expense', 'ignored']),
  potId: nullableId,
});

export const payloadSchema = z.object({
  app: z.literal('salarypots'),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  data: z.object({
    settings: z.array(settingsSchema).max(1),
    accounts: z.array(accountSchema),
    pots: z.array(potSchema),
    transactions: z.array(transactionSchema),
    recurring: z.array(recurringSchema),
    pending: z.array(pendingSchema),
    reconciliations: z.array(reconciliationSchema),
  }),
});

export type BackupPayload = z.infer<typeof payloadSchema>;

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/**
 * Migrations keyed by the version they upgrade FROM. Add an entry whenever
 * SCHEMA_VERSION is bumped, e.g. `1: (p) => ({ ...p, schemaVersion: 2, ... })`.
 */
const MIGRATIONS: Record<number, Migration> = {};

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

export function migratePayload(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') throw new BackupFormatError('This is not a SalaryPots backup.');
  let current = raw as Record<string, unknown>;
  if (current.app !== 'salarypots') throw new BackupFormatError('This is not a SalaryPots backup.');
  let version = typeof current.schemaVersion === 'number' ? current.schemaVersion : 0;
  if (version > SCHEMA_VERSION) {
    throw new BackupFormatError('This backup was made by a newer version of SalaryPots. Update the app first.');
  }
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new BackupFormatError(`Cannot upgrade a backup from version ${version}.`);
    current = step(current);
    version = current.schemaVersion as number;
  }
  return current;
}

/** Migrates, validates and cross-checks a decrypted payload. */
export function parsePayload(raw: unknown): BackupPayload {
  const migrated = migratePayload(raw);
  const result = payloadSchema.safeParse(migrated);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue ? issue.path.join('.') : '';
    throw new BackupFormatError(`The backup file is damaged or incomplete${where ? ` (${where})` : ''}.`);
  }
  const { data } = result.data;
  const accountIds = new Set(data.accounts.map((a) => a.id));
  if (data.pots.some((p) => !accountIds.has(p.accountId))) {
    throw new BackupFormatError('The backup has pots that belong to a missing account.');
  }
  return result.data;
}

export interface PayloadCounts {
  accounts: number;
  pots: number;
  transactions: number;
  recurring: number;
}

export function payloadCounts(p: BackupPayload): PayloadCounts {
  return {
    accounts: p.data.accounts.length,
    pots: p.data.pots.length,
    transactions: p.data.transactions.length,
    recurring: p.data.recurring.length,
  };
}
