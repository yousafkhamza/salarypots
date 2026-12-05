/** Builds and encrypts full-data backups, and saves them as files. */
import { db, SCHEMA_VERSION } from '../../db/db';
import { encryptText, type KeyBundle } from '../../lib/crypto';
import { todayISO } from '../../lib/dates';
import type { BackupPayload } from './schema';

export async function buildPayload(): Promise<BackupPayload> {
  const [settings, accounts, pots, transactions, recurring, pending, reconciliations] = await Promise.all([
    db.settings.toArray(),
    db.accounts.toArray(),
    db.pots.toArray(),
    db.transactions.toArray(),
    db.recurring.toArray(),
    db.pending.toArray(),
    db.reconciliations.toArray(),
  ]);
  return {
    app: 'salarypots',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: { settings, accounts, pots, transactions, recurring, pending, reconciliations },
  };
}

export async function encryptPayload(payload: BackupPayload, bundle: KeyBundle): Promise<string> {
  return JSON.stringify(await encryptText(JSON.stringify(payload), bundle));
}

export function backupFileName(): string {
  return `salarypots-${todayISO()}.salarypots`;
}

/** Shares the encrypted file via the Web Share API, falling back to a download. Returns how it was saved. */
export async function saveFile(content: string, fileName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([content], fileName, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'SalaryPots backup' });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Fall through to download if sharing failed for another reason.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
