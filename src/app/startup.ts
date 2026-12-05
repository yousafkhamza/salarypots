import { startAutoBackup } from '../features/backup/autoBackup';
import { ensureDailySnapshot } from '../features/backup/snapshots';
import { generateDueRecurring, prunePending } from '../features/recurring/engine';
import { todayISO } from '../lib/dates';

let ran = false;

/** Runs once per app open after onboarding. */
export async function runStartupTasks(): Promise<void> {
  if (ran) return;
  ran = true;
  startAutoBackup();
  const today = todayISO();
  await generateDueRecurring(today);
  await prunePending();
  await ensureDailySnapshot(today);
}

/** Re-checks when the app comes back to the foreground on a new day. */
export function watchDayChange(): () => void {
  let day = todayISO();
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    const now = todayISO();
    if (now !== day) {
      day = now;
      void generateDueRecurring(now).then(() => ensureDailySnapshot(now));
    }
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => document.removeEventListener('visibilitychange', onVisible);
}
