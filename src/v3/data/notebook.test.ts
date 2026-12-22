import { describe, expect, it } from 'vitest';
import type { Exam, Review, StudySession, Topic } from '../../domain/entities';
import { notebookEntries } from './notebook';

const base = { createdAt: 0, updatedAt: 0 };
const at = (date: string) => new Date(`${date}T12:00:00`).getTime();

describe('notebookEntries', () => {
  it('joins reviews, sessions and mock exams, newest first, without repeating a session that became a review', () => {
    const topics: Topic[] = [{ ...base, id: 't', title: 'Crase', subjectId: 'port', lessonIds: [] }];
    const reviews: Review[] = [
      { ...base, id: 'r', targetKind: 'topic', targetId: 't', at: at('2026-12-02'), date: '2026-12-02', rating: 2, notes: 'à qual' },
      { ...base, id: 'plain', targetKind: 'topic', targetId: 't', at: at('2026-12-03'), date: '2026-12-03', rating: 3 },
    ];
    const sessions: StudySession[] = [
      { ...base, id: 's', createdAt: at('2026-12-04'), date: '2026-12-04', kind: 'questions', minutes: 10, subjectId: 'mat', errors: { careless: 1 } },
      { ...base, id: 'dup', createdAt: at('2026-12-02'), date: '2026-12-02', kind: 'questions', minutes: 10, notes: 'à qual', reviewId: 'r' },
    ];
    const exams: Exam[] = [{ ...base, id: 'e', title: 'ENARE 1', date: '2026-12-03', total: 100, correct: 70, subjectIds: ['port', 'mat'], notes: 'Faltou tempo' }];
    const entries = notebookEntries({ reviews, sessions, topics, exams });
    expect(entries.map(e => e.id)).toEqual(['s', 'e', 'r']);
    expect(entries.map(e => e.subjectIds)).toEqual([['mat'], ['port', 'mat'], ['port']]);
    expect(entries[1].examTitle).toBe('ENARE 1');
  });
});
