import { COLLECTIONS, type CollectionName, type Entity, type EntityTypes } from './entities';

// Whole-account backup: every 3.0 collection in one JSON file. Restoring only adds and updates
// (a row from the file wins when it is newer than the one saved); nothing is deleted, so importing
// an old backup cannot wipe recent work.

export const BACKUP_FORMAT = 'reviewflow.backup';
export const BACKUP_VERSION = 1;

export type BackupData = { [K in CollectionName]?: EntityTypes[K][] };

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  collections: BackupData;
}

export function buildBackup(data: BackupData, now: number): Backup {
  const collections: BackupData = {};
  for (const name of COLLECTIONS) {
    const rows = data[name];
    if (rows?.length) (collections as Record<string, Entity[]>)[name] = [...rows].sort((a, b) => a.id.localeCompare(b.id));
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now, collections };
}

export type ParsedBackup = { ok: true; backup: Backup; skipped: string[] } | { ok: false; error: string };

const isRow = (row: unknown): row is Entity => {
  const r = row as Partial<Entity> | null;
  return typeof r === 'object' && r !== null && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= 300
    && typeof r.createdAt === 'number' && typeof r.updatedAt === 'number';
};

/** Reads a backup file. Unknown collections and malformed rows are skipped and reported. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'O arquivo não é um JSON válido.' }; }
  const file = raw as Partial<Backup> | null;
  if (!file || typeof file !== 'object' || file.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'Este arquivo não é um backup do ReviewFlow 3.0. Para cronogramas, use Importar em Plano de estudo.' };
  }
  if (file.version !== BACKUP_VERSION) return { ok: false, error: `Versão de backup ${String(file.version)} não suportada.` };
  const skipped: string[] = [];
  const collections: BackupData = {};
  for (const [name, rows] of Object.entries(file.collections ?? {})) {
    if (!(COLLECTIONS as readonly string[]).includes(name)) { skipped.push(`coleção desconhecida “${name}”`); continue; }
    if (!Array.isArray(rows)) { skipped.push(`“${name}” não é uma lista`); continue; }
    const good = rows.filter(isRow);
    if (good.length < rows.length) skipped.push(`${rows.length - good.length} item(ns) inválido(s) em “${name}”`);
    (collections as Record<string, Entity[]>)[name] = good;
  }
  return { ok: true, backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: Number(file.exportedAt) || 0, collections }, skipped };
}

export interface RestorePlan {
  writes: BackupData;
  added: number;
  updated: number;
  kept: number;
}

/** What restoring `backup` over `current` writes: rows missing here, or newer in the file. */
export function planRestore(backup: Backup, current: BackupData): RestorePlan {
  const writes: BackupData = {};
  let added = 0;
  let updated = 0;
  let kept = 0;
  for (const name of COLLECTIONS) {
    const incoming = (backup.collections[name] ?? []) as Entity[];
    if (!incoming.length) continue;
    const saved = new Map(((current[name] ?? []) as Entity[]).map(r => [r.id, r]));
    const rows: Entity[] = [];
    for (const row of incoming) {
      const mine = saved.get(row.id);
      if (!mine) { rows.push(row); added++; } else if (row.updatedAt > mine.updatedAt) { rows.push(row); updated++; } else kept++;
    }
    if (rows.length) (writes as Record<string, Entity[]>)[name] = rows;
  }
  return { writes, added, updated, kept };
}

export const countRows = (data: BackupData) => Object.values(data).reduce((sum, rows) => sum + (rows?.length ?? 0), 0);
