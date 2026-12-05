/** The backup key lives on this device only, as a non-extractable CryptoKey in IndexedDB. */
import { db } from '../../db/db';
import { createKeyBundle, type KeyBundle } from '../../lib/crypto';

export async function getKeyBundle(): Promise<KeyBundle | null> {
  const row = await db.secrets.get('backupKey');
  return row ? { key: row.key, salt: row.salt, iterations: row.iterations } : null;
}

export async function saveKeyBundle(bundle: KeyBundle): Promise<void> {
  await db.secrets.put({ id: 'backupKey', key: bundle.key, salt: bundle.salt, iterations: bundle.iterations, createdAt: Date.now() });
}

export async function setPassphrase(passphrase: string): Promise<KeyBundle> {
  const bundle = await createKeyBundle(passphrase);
  await saveKeyBundle(bundle);
  return bundle;
}

export async function clearKeyBundle(): Promise<void> {
  await db.secrets.delete('backupKey');
}

export const MIN_PASSPHRASE_LENGTH = 8;
