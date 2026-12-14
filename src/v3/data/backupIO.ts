import { type Backup, type BackupData, planRestore, type RestorePlan } from '../../domain/backup';
import { COLLECTIONS, type CollectionName } from '../../domain/entities';
import type { StudyRepository } from '../../data/repository';

/** Every 3.0 collection of the signed-in account. */
export async function readAll(repo: StudyRepository): Promise<BackupData> {
  const lists = await Promise.all(COLLECTIONS.map(name => repo.list(name)));
  return Object.fromEntries(COLLECTIONS.map((name, i) => [name, lists[i]])) as BackupData;
}

/** Adds and updates from a backup (never deletes). `synced` settles when the server has it all. */
export async function restoreBackup(repo: StudyRepository, backup: Backup): Promise<RestorePlan & { synced: Promise<void> }> {
  const plan = planRestore(backup, await readAll(repo));
  const synced = Object.entries(plan.writes).map(([name, rows]) => repo.put(name as CollectionName, rows as never).synced);
  return { ...plan, synced: Promise.all(synced).then(() => undefined) };
}

/** Waits for the server, but never longer than `ms` (offline writes stay queued on the device). */
export const settle = (synced: Promise<void>, ms = 10_000) =>
  Promise.race([synced.catch(() => undefined), new Promise<void>(r => setTimeout(r, ms))]);
