import { describe, expect, it, vi } from 'vitest';
import type { CollectionName, Entity } from '../domain/entities';
import { type BootStore, createSyncedRepository, type OutboxEntry, type StoredRow, type SyncBackend, type SyncSink } from './syncedRepository';

function memoryBoot(initial: Partial<Record<CollectionName, Entity[]>> = {}, outbox: OutboxEntry[] = []) {
  const saved = { ...initial };
  let queue = outbox;
  const boot: BootStore = {
    load: name => saved[name],
    save: (name, rows) => { saved[name] = rows; },
    loadOutbox: () => queue,
    saveOutbox: entries => { queue = entries; },
  };
  return { boot, saved, outbox: () => queue };
}

function fakeBackend() {
  const sinks = new Map<CollectionName, SyncSink>();
  const writes: { collection: CollectionName; rows: StoredRow[] }[] = [];
  let release: (() => void) | undefined;
  const backend: SyncBackend = {
    follow: (name, sink) => { sinks.set(name, sink); },
    write: (collection, rows) => {
      writes.push({ collection, rows });
      return new Promise<void>(resolve => { release = resolve; });
    },
  };
  return { backend, sinks, writes, confirmLast: () => release?.() };
}

const deck = (id: string, title = 'Deck') => ({ id, title, createdAt: 1, updatedAt: 1 });
const tick = () => new Promise(r => setTimeout(r, 0));

describe('synced repository', () => {
  it('opens with the saved snapshot before any backend is attached', async () => {
    const { boot } = memoryBoot({ decks: [deck('d1')] });
    const repo = createSyncedRepository({ boot });
    const seen = vi.fn();
    repo.watch('decks', seen);
    expect(seen).toHaveBeenCalledWith([expect.objectContaining({ id: 'd1' })]);
    expect(await repo.get('decks', 'd1')).toMatchObject({ title: 'Deck' });
  });

  it('waits for the backend when a collection has no snapshot', async () => {
    const repo = createSyncedRepository({ boot: memoryBoot().boot });
    const seen = vi.fn();
    repo.watch('cards', seen);
    const listed = repo.list('cards');
    expect(seen).not.toHaveBeenCalled();
    const { backend, sinks } = fakeBackend();
    repo.attach(backend);
    sinks.get('cards')?.apply([{ id: 'c1', createdAt: 1, updatedAt: 1 }], false);
    expect(seen).toHaveBeenCalledTimes(1);
    expect((await listed).map(r => r.id)).toEqual(['c1']);
  });

  it('queues writes made before the backend and sends them when it attaches', async () => {
    const store = memoryBoot({ decks: [] });
    const repo = createSyncedRepository({ boot: store.boot, clock: () => 5 });
    const { synced } = repo.put('decks', [{ id: 'd1', title: 'Novo' }]);
    expect(store.outbox()).toHaveLength(1);
    expect((await repo.list('decks')).map(d => d.title)).toEqual(['Novo']);
    const { backend, writes, confirmLast } = fakeBackend();
    repo.attach(backend);
    expect(writes[0]).toMatchObject({ collection: 'decks', rows: [{ id: 'd1', title: 'Novo', updatedAt: 5 }] });
    confirmLast();
    await synced;
    await tick();
    expect(store.outbox()).toEqual([]);
  });

  it('removes with a tombstone and hides the row', async () => {
    const repo = createSyncedRepository({ boot: memoryBoot({ decks: [deck('d1'), deck('d2')] }).boot, clock: () => 9 });
    const { backend, writes } = fakeBackend();
    repo.attach(backend);
    repo.remove('decks', ['d1']);
    expect(writes.at(-1)).toMatchObject({ collection: 'decks', rows: [{ id: 'd1', deleted: true, updatedAt: 9 }] });
    expect((await repo.list('decks')).map(d => d.id)).toEqual(['d2']);
    expect(await repo.get('decks', 'd1')).toBeUndefined();
  });

  it('does not let incoming rows undo a write the server has not confirmed', async () => {
    const repo = createSyncedRepository({ boot: memoryBoot({ decks: [deck('d1', 'Velho')] }).boot, clock: () => 7 });
    const { backend, sinks, confirmLast } = fakeBackend();
    repo.attach(backend);
    const { synced } = repo.put('decks', [{ ...deck('d1'), title: 'Novo' }]);
    sinks.get('decks')?.apply([deck('d1', 'Velho')], true);
    expect((await repo.get('decks', 'd1'))?.title).toBe('Novo');
    confirmLast();
    await synced;
    // Once confirmed, the server is the source of truth again (another device edited it).
    sinks.get('decks')?.apply([{ ...deck('d1', 'Outro aparelho'), updatedAt: 20 }], true);
    expect((await repo.get('decks', 'd1'))?.title).toBe('Outro aparelho');
  });

  it('applies tombstones from other devices and resolves confirmed after the server answers', async () => {
    const repo = createSyncedRepository({ boot: memoryBoot({ decks: [deck('d1')] }).boot });
    const { backend, sinks } = fakeBackend();
    repo.attach(backend);
    let confirmed = false;
    void repo.confirmed?.(['decks']).then(() => { confirmed = true; });
    sinks.get('decks')?.apply([deck('d1')], false);
    await tick();
    expect(confirmed).toBe(false);
    sinks.get('decks')?.apply([{ id: 'd1', createdAt: 1, updatedAt: 3, deleted: true }], true);
    await tick();
    expect(confirmed).toBe(true);
    expect(await repo.list('decks')).toEqual([]);
  });

  it('saves the live rows (no tombstones) to the snapshot', async () => {
    vi.useFakeTimers();
    const store = memoryBoot({ decks: [deck('d1'), deck('d2')] });
    const repo = createSyncedRepository({ boot: store.boot, clock: () => 3 });
    repo.attach(fakeBackend().backend);
    repo.remove('decks', ['d1']);
    vi.advanceTimersByTime(500);
    vi.useRealTimers();
    expect(store.saved.decks?.map(d => d.id)).toEqual(['d2']);
  });
});
