/** Automatic daily local snapshots inside IndexedDB (last 7 days). */
import { db, newId } from '../../db/db';
import { todayISO } from '../../lib/dates';
import { buildPayload } from './payload';

export const SNAPSHOT_KEEP = 7;

export async function ensureDailySnapshot(today: string = todayISO()): Promise<void> {
  const settings = await db.settings.get('app');
  if (!settings?.onboarded) return;
  const existing = await db.snapshots.where('day').equals(today).count();
  if (existing > 0) return;
  const payload = await buildPayload();
  await db.snapshots.add({ id: newId(), day: today, createdAt: Date.now(), payload: JSON.stringify(payload) });
  const all = await db.snapshots.orderBy('day').reverse().toArray();
  const stale = all.slice(SNAPSHOT_KEEP).map((s) => s.id);
  if (stale.length) await db.snapshots.bulkDelete(stale);
}
