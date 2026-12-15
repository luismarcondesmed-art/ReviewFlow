import { describe, expect, it, vi } from 'vitest';
import { createMemoryRepository } from '../../data/repository';
import { defaultProfile, type Review } from '../../domain/entities';

vi.mock('../ui/toast', () => ({ useToast: () => () => undefined }));
vi.mock('./RepositoryProvider', () => ({ useRepository: () => ({}) }));
vi.mock('./useProfile', () => ({ useProfile: () => undefined }));

const { rescheduleAll } = await import('./study');
const { replayMemory } = await import('./memory');

const review = (id: string, targetId: string, date: string, rating: Review['rating'], targetKind: Review['targetKind'] = 'topic'): Review =>
  ({ id, targetId, targetKind, date, at: Date.parse(`${date}T12:00:00`), rating, createdAt: 1, updatedAt: 1 });

describe('rescheduleAll', () => {
  it('recomputes topics and cards with the new settings and writes only what changed', async () => {
    const repo = createMemoryRepository();
    const profile = defaultProfile(0);
    const reviews = [review('r1', 't1', '2026-11-01', 3), review('r2', 't1', '2026-11-05', 3), review('r3', 'c1', '2026-11-02', 3, 'card')];
    repo.put('reviews', reviews);
    repo.put('topics', [{ id: 't1', title: 'Arritmias', subjectId: 'cardio', lessonIds: [], memory: replayMemory(reviews.slice(0, 2), profile.fsrs) }]);
    repo.put('cards', [{ id: 'c1', deckId: 'd1', front: 'a', back: 'b', memory: replayMemory([reviews[2]], profile.fsrs) }]);
    repo.put('topics', [{ id: 't2', title: 'Sem histórico', subjectId: 'cardio', lessonIds: [] }]);

    // Same settings: nothing to write.
    expect(await rescheduleAll(repo, profile)).toBe(0);

    const strict = { ...profile, fsrs: { ...profile.fsrs, desiredRetention: 0.95 } };
    expect(await rescheduleAll(repo, strict)).toBe(2);
    const topic = await repo.get('topics', 't1');
    expect(topic?.memory?.dueAt).toBe(replayMemory(reviews.slice(0, 2), strict.fsrs)?.dueAt);
    expect((await repo.get('topics', 't2'))?.memory).toBeUndefined();
  });
});
