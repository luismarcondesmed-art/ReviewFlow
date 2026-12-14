import { describe, expect, it } from 'vitest';
import { planScheduleImport, scheduleToFile } from './toEntities';
import { parseSchedule } from './validate';

describe('scheduleToFile', () => {
  it('exports a schedule that imports back to the same lessons', () => {
    const file = {
      format: 'reviewflow.schedule', version: 1, id: 'meu-plano', title: 'Meu plano',
      blocks: [{ id: 'b1', title: 'Semana 1', lessons: [
        { id: 'l1', title: 'Limites', subject: 'Cálculo I', date: '2026-12-15', durationMinutes: 50, priority: 'high' },
        { id: 'l2', title: 'Derivadas', subject: 'Cálculo I' },
      ] }],
    };
    const parsed = parseSchedule(JSON.stringify(file));
    if (!parsed.ok) throw new Error('fixture');
    const plan = planScheduleImport(parsed.schedule, { now: 1, origin: 'manual' });
    const names = new Map(plan.newSubjects.map(s => [s.id, s.name]));
    const back = scheduleToFile(plan.schedule, plan.lessons, id => names.get(id) ?? id);
    const again = parseSchedule(JSON.stringify(back));
    expect(again.ok).toBe(true);
    expect(back).toEqual(parsed.schedule);
  });
});
