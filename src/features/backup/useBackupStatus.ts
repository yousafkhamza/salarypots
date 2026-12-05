import { useLiveQuery } from 'dexie-react-hooks';
import { useSyncExternalStore } from 'react';
import { db } from '../../db/db';
import { getAutoBackupState, subscribeAutoBackup, type AutoBackupState } from './autoBackup';
import { isDriveConfigured } from './drive';

export const STALE_BACKUP_MS = 7 * 86_400_000;

export interface BackupStatus {
  lastBackupAt: number | null;
  lastBackupKind: 'drive' | 'file' | null;
  driveEnabled: boolean;
  driveError: string | null;
  hasKey: boolean;
  stale: boolean;
  salaryPrompt: boolean;
  autoState: AutoBackupState;
}

export function useBackupStatus(): BackupStatus | undefined {
  const autoState = useSyncExternalStore(subscribeAutoBackup, getAutoBackupState);
  return useLiveQuery(async () => {
    const rows = await db.meta.bulkGet(['lastBackupAt', 'lastBackupKind', 'driveEnabled', 'driveError', 'salaryBackupPrompt']);
    const [at, kind, drive, error, salaryPrompt] = rows.map((r) => r?.value);
    const hasKey = (await db.secrets.count()) > 0;
    const lastBackupAt = typeof at === 'number' ? at : null;
    return {
      lastBackupAt,
      lastBackupKind: kind === 'drive' || kind === 'file' ? kind : null,
      driveEnabled: isDriveConfigured && drive === true,
      driveError: typeof error === 'string' ? error : null,
      hasKey,
      stale: lastBackupAt === null || Date.now() - lastBackupAt > STALE_BACKUP_MS,
      salaryPrompt: salaryPrompt === true,
      autoState,
    };
  }, [autoState]);
}
