import { describe, expect, it } from 'vitest';
import { lessonsOf } from '../../domain/schedule/format';
import { parseSchedule } from '../../domain/schedule/validate';
import { distributeDates, PRESETS, presetToSchedule } from './presets';

describe('2.0 presets in the 3.0 format', () => {
  it('spreads lessons over study days only', () => {
    // 2026-12-11 is a Friday; Saturday and Sunday have no study time.
    const week = [0, 60, 60, 60, 60, 60, 0] as [number, number, number, number, number, number, number];
    expect(distributeDates(5, '2026-12-11', 2, week)).toEqual(['2026-12-11', '2026-12-11', '2026-12-14', '2026-12-14', '2026-12-15']);
    expect(distributeDates(2, '2026-12-12', 1, week)).toEqual(['2026-12-14', '2026-12-15']);
  });

  it.each(PRESETS.map(p => [p.code, p] as const))('%s converts into a valid schedule', async (_code, preset) => {
    const items = await preset.load();
    const file = presetToSchedule(preset, items, { start: '2026-12-09', perDay: 3 });
    const result = parseSchedule(file);
    if (!result.ok) throw new Error(result.errors.slice(0, 3).map(e => `${e.path}: ${e.message}`).join('\n'));
    const lessons = lessonsOf(result.schedule);
    expect(lessons).toHaveLength(items.length);
    expect(new Set(lessons.map(l => l.id)).size).toBe(lessons.length);
    expect(lessons[0].date).toBe('2026-12-09');
    // Ids must not depend on dates, so re-adding with another start keeps progress.
    const again = parseSchedule(presetToSchedule(preset, items, { start: '2027-01-04', perDay: 2 }));
    expect(again.ok && lessonsOf(again.schedule).map(l => l.id)).toEqual(lessons.map(l => l.id));
  });
});
