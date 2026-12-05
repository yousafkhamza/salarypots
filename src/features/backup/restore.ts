/** Decrypts, validates and restores backups (loaded only when restoring). */
import { db } from '../../db/db';
import { decryptWithKey, decryptWithPassphrase, isEnvelope, type EncryptedEnvelope, type KeyBundle } from '../../lib/crypto';
import { BackupFormatError, parsePayload, type BackupPayload } from './schema';

/** Replaces all user data with the payload in one transaction. */
export async function replaceAllData(payload: BackupPayload): Promise<void> {
  const d = payload.data;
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
      await db.settings.bulkAdd(d.settings);
      await db.accounts.bulkAdd(d.accounts);
      await db.pots.bulkAdd(d.pots);
      await db.transactions.bulkAdd(d.transactions);
      await db.recurring.bulkAdd(d.recurring);
      await db.pending.bulkAdd(d.pending);
      await db.reconciliations.bulkAdd(d.reconciliations);
    },
  );
}

export function parseEnvelopeText(text: string): EncryptedEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupFormatError('This file is not a SalaryPots backup.');
  }
  if (!isEnvelope(parsed)) throw new BackupFormatError('This file is not an encrypted SalaryPots backup.');
  return parsed;
}

export async function decryptEnvelope(
  envelope: EncryptedEnvelope,
  secret: { passphrase: string } | { key: CryptoKey },
): Promise<{ payload: BackupPayload; bundle: KeyBundle | null }> {
  if ('key' in secret) {
    const text = await decryptWithKey(envelope, secret.key);
    return { payload: parsePayload(JSON.parse(text)), bundle: null };
  }
  const { plaintext, bundle } = await decryptWithPassphrase(envelope, secret.passphrase);
  return { payload: parsePayload(JSON.parse(plaintext)), bundle };
}

export async function restoreSnapshot(id: string): Promise<void> {
  const snap = await db.snapshots.get(id);
  if (!snap) throw new Error('Snapshot not found');
  await replaceAllData(parsePayload(JSON.parse(snap.payload)));
}
