import { describe, expect, it } from 'vitest';
import type { WeeklyMinutes } from '../entities';
import { parseSchedule } from '../schedule/validate';
import type { EditalSubject } from './parse';
import { coverage, orderTopics, placeOnDays, planEdital, replanDates } from './plan';

const subject = (id: string, priority: EditalSubject['priority'], n: number): EditalSubject => ({
  id, name: id.toUpperCase(), priority,
  topics: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i + 1}`, title: `${id} ${i + 1}`, priority })),
});

// 2026-12-14 is a Monday. Weekdays 100 min, weekends off: 70 free minutes a day after reviews.
const weekdays: WeeklyMinutes = [0, 100, 100, 100, 100, 100, 0];

describe('orderTopics', () => {
  it('interleaves disciplines and brings the more important one up more often', () => {
    const order = orderTopics([subject('a', 'high', 4), subject('b', 'low', 2)]).map(o => o.topic.id);
    expect(order).toEqual(['a-1', 'b-1', 'a-2', 'a-3', 'b-2', 'a-4']);
  });

  it('puts essential topics first inside a discipline', () => {
    const s = subject('a', 'medium', 3);
    s.topics[2].priority = 'essential';
    expect(orderTopics([s]).map(o => o.topic.id)).toEqual(['a-3', 'a-1', 'a-2']);
  });
});

describe('placeOnDays', () => {
  it('fills study days and skips days without time', () => {
    expect(placeOnDays([60, 60, 60, 60, 60, 60], '2026-12-18', { weeklyMinutes: weekdays }))
      .toEqual(['2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
  });

  it('returns nothing when no day has time', () => {
    expect(placeOnDays([60], '2026-12-14', { weeklyMinutes: [0, 0, 0, 0, 0, 0, 0] })).toEqual([]);
  });
});

describe('planEdital', () => {
  const options = { title: 'Concurso X', start: '2026-12-14', finalWeeks: 2, minutesPerTopic: 60, capacity: { weeklyMinutes: weekdays } };

  it('builds a valid schedule in weekly blocks', () => {
    const plan = planEdital([subject('a', 'medium', 6), subject('b', 'medium', 4)], { ...options, examDate: '2027-02-01' });
    expect(plan.topics).toBe(10);
    expect(plan.firstPassEnd).toBe('2026-12-25');
    expect(plan.target).toBe('2027-01-18');
    expect(plan.fits).toBe(true);
    expect(plan.schedule.blocks.map(b => b.lessons.length)).toEqual([5, 5]);
    expect(plan.schedule.blocks[0].title).toBe('Semana 1 · 14/12 a 20/12');
    const parsed = parseSchedule(JSON.stringify(plan.schedule));
    expect(parsed.ok).toBe(true);
  });

  it('says when the first pass does not end before the reta final', () => {
    const s = subject('a', 'medium', 30);
    s.topics.slice(20).forEach(t => { t.priority = 'low'; });
    const plan = planEdital([s], { ...options, examDate: '2027-01-04' });
    expect(plan.fits).toBe(false);
    expect(plan.cuttable).toBe(10);
  });
});

describe('replanDates', () => {
  it('moves pending lessons forward from the new start, in order', () => {
    const dates = replanDates([{ id: 'x', durationMinutes: 60 }, { id: 'y' }], '2026-12-19', { weeklyMinutes: weekdays });
    expect([...dates.values()]).toEqual(['2026-12-21', '2026-12-22']);
  });
});

describe('coverage', () => {
  it('counts seen and missing per discipline, weighting the total by importance', () => {
    const c = coverage([
      { subjectId: 'a', status: 'done', priority: 'essential' },
      { subjectId: 'a', status: 'pending', priority: 'optional' },
      { subjectId: 'b', status: 'pending' },
      { subjectId: 'b', status: 'skipped' },
    ]);
    expect(c.subjects).toEqual([{ subjectId: 'b', done: 0, total: 1 }, { subjectId: 'a', done: 1, total: 2 }]);
    expect(c.weighted).toBeCloseTo(3 / (3 + 0.6 + 1.5));
  });
});
