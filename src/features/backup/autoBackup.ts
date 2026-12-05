/**
 * Watches user-data tables. After changes it (debounced) uploads an encrypted
 * backup to Drive, flushes when the app is hidden, and asks for persistent storage
 * on the first meaningful save.
 */
import Dexie from 'dexie';
import { DATA_TABLES, db } from '../../db/db';
import { deleteMeta, getMeta, markBackup, setMeta } from '../../db/meta';
import { requestPersistentStorage } from '../../lib/platform';
import { DriveAuthError, isDriveEnabled, uploadDriveBackup } from './drive';
import { getKeyBundle } from './keyStore';
import { buildPayload, encryptPayload } from './payload';

export type AutoBackupState = 'idle' | 'waiting' | 'saving' | 'saved' | 'needs-signin' | 'error';

const DEBOUNCE_MS = 10_000;
let timer: ReturnType<typeof setTimeout> | null = null;
let dirty = false;
let running = false;
let state: AutoBackupState = 'idle';
const listeners = new Set<() => void>();
let started = false;

function setState(next: AutoBackupState) {
  state = next;
  listeners.forEach((l) => l());
}

export function subscribeAutoBackup(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAutoBackupState(): AutoBackupState {
  return state;
}

/** Uploads now if Drive backup is on, a key exists and we have a token. */
export async function runDriveBackup(): Promise<boolean> {
  if (running) return false;
  if (!(await isDriveEnabled())) {
    dirty = false;
    return false;
  }
  const bundle = await getKeyBundle();
  if (!bundle) return false;
  running = true;
  setState('saving');
  try {
    const content = await encryptPayload(await buildPayload(), bundle);
    await uploadDriveBackup(content);
    await markBackup('drive');
    await deleteMeta('driveError');
    dirty = false;
    setState('saved');
    return true;
  } catch (err) {
    const needsSignIn = err instanceof DriveAuthError;
    await setMeta('driveError', needsSignIn ? 'signin' : err instanceof Error ? err.message : 'Backup failed');
    setState(needsSignIn ? 'needs-signin' : 'error');
    return false;
  } finally {
    running = false;
  }
}

function schedule() {
  dirty = true;
  if (timer) clearTimeout(timer);
  setState('waiting');
  timer = setTimeout(() => {
    timer = null;
    void Dexie.ignoreTransaction(() => runDriveBackup());
  }, DEBOUNCE_MS);
}

let persistChecked = false;

async function onFirstSave() {
  if (persistChecked) return;
  persistChecked = true;
  if (await getMeta('persistRequested')) return;
  await setMeta('persistRequested', true);
  await requestPersistentStorage();
}

export function startAutoBackup(): void {
  if (started) return;
  started = true;
  const onChange = () => {
    // Hooks run inside the writer's Dexie transaction: run side effects outside it.
    setTimeout(() => {
      schedule();
      void Dexie.ignoreTransaction(() => onFirstSave());
    }, 0);
  };
  for (const name of DATA_TABLES) {
    const table = db.table(name);
    table.hook('creating', onChange);
    table.hook('updating', onChange);
    table.hook('deleting', onChange);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty) {
      if (timer) clearTimeout(timer);
      timer = null;
      void runDriveBackup();
    }
  });
}
