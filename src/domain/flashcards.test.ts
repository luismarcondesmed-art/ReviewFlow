import { describe, expect, it } from 'vitest';
import type { Card } from './entities';
import { deckCounts, exportCards, parseCards, studyQueue } from './flashcards';

const card = (id: string, createdAt: number, dueAt?: string): Card => ({
  id, deckId: 'd', front: id, back: id, createdAt, updatedAt: createdAt,
  ...(dueAt ? { memory: { model: 'fsrs-7', dueAt, stability: 1, difficulty: 5, reps: 1, lapses: 0, lastReviewAt: '2026-12-01' } } : {}),
});

describe('parseCards', () => {
  it('reads tab, semicolon and pipe separated lines and skips the rest', () => {
    const { cards, skipped } = parseCards('Capital da França\tParis\nH2O ; água\r\n# comentário\n\nsem separador\nA | B\n; sem frente');
    expect(cards).toEqual([{ front: 'Capital da França', back: 'Paris' }, { front: 'H2O', back: 'água' }, { front: 'A', back: 'B' }]);
    expect(skipped).toBe(2);
  });

  it('round-trips through exportCards', () => {
    const cards = [{ front: 'a\tb', back: 'linha\nnova' }, { front: 'x', back: 'y' }];
    expect(parseCards(exportCards(cards)).cards).toEqual([{ front: 'a b', back: 'linha nova' }, { front: 'x', back: 'y' }]);
  });
});

describe('studyQueue', () => {
  it('puts due cards first, most overdue first, then a limited number of new cards', () => {
    const cards = [card('new2', 3), card('late', 1, '2026-12-01'), card('future', 2, '2026-12-30'), card('new1', 2), card('today', 0, '2026-12-14')];
    expect(studyQueue(cards, '2026-12-14', 1).map(c => c.id)).toEqual(['late', 'today', 'new1']);
    expect(deckCounts(cards, '2026-12-14')).toEqual({ total: 5, due: 2, fresh: 2, today: 4 });
  });
});
