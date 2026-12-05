import { db } from './db';

export type BackupKind = 'drive' | 'file';

export interface MetaValues {
  lastBackupAt: number;
  lastBackupKind: BackupKind;
  lastDriveBackupAt: number;
  driveEnabled: boolean;
  driveError: string;
  persistRequested: boolean;
  installNudgeDismissedAt: number;
  salaryBackupPrompt: boolean;
}

export async function getMeta<K extends keyof MetaValues>(key: K): Promise<MetaValues[K] | undefined> {
  const row = await db.meta.get(key);
  return row?.value as MetaValues[K] | undefined;
}

export async function setMeta<K extends keyof MetaValues>(key: K, value: MetaValues[K]): Promise<void> {
  await db.meta.put({ key, value });
}

export async function deleteMeta(key: keyof MetaValues): Promise<void> {
  await db.meta.delete(key);
}

export async function markBackup(kind: BackupKind): Promise<void> {
  const now = Date.now();
  await db.meta.bulkPut([
    { key: 'lastBackupAt', value: now },
    { key: 'lastBackupKind', value: kind },
    ...(kind === 'drive' ? [{ key: 'lastDriveBackupAt', value: now }] : []),
  ]);
}
