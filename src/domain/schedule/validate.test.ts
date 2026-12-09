import { describe, expect, it } from 'vitest';
import { lessonsOf } from './format';
import { formatScheduleIssues, parseSchedule } from './validate';

const minimal = {
  format: 'reviewflow.schedule',
  version: 1,
  title: 'Cálculo I — 2027.1',
  blocks: [{ title: 'Semana 1', week: 1, lessons: [{ title: 'Limites', subject: 'Cálculo' }] }],
};

describe('parseSchedule', () => {
  it('accepts a minimal schedule and fills stable ids', () => {
    const result = parseSchedule(minimal);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual([]);
    expect(result.schedule.id).toBe('calculo-i-2027-1');
    expect(result.schedule.blocks[0].id).toBe('semana-1');
    expect(lessonsOf(result.schedule)[0].id).toBe('semana-1-calculo-limites');
    // Same input, same ids: re-importing an AI-generated file must not duplicate lessons.
    const again = parseSchedule(minimal);
    expect(again.ok && lessonsOf(again.schedule)[0].id).toBe('semana-1-calculo-limites');
  });

  it('reads JSON text, including a fenced block pasted from a chat', () => {
    const result = parseSchedule('```json\n' + JSON.stringify(minimal) + '\n```');
    expect(result.ok).toBe(true);
  });

  it('reports invalid JSON in plain language', () => {
    const result = parseSchedule('{ title: ');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0].message).toMatch(/JSON válido/);
  });

  it('lists every problem with its path', () => {
    const result = parseSchedule({
      title: '',
      blocks: [{ title: 'S1', lessons: [{ title: 'Aula', date: '2027-02-30' }, 'x'] }, { title: 'S2', lessons: [] }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const paths = result.errors.map(e => e.path);
    expect(paths).toEqual(expect.arrayContaining([
      '$.title',
      '$.blocks[0].lessons[0].subject',
      '$.blocks[0].lessons[0].date',
      '$.blocks[0].lessons[1]',
      '$.blocks[1].lessons',
    ]));
    expect(formatScheduleIssues(result.errors)[0]).toBe('title: campo obrigatório.');
  });

  it('normalises Portuguese priorities and tracks, warning on unknown values', () => {
    const result = parseSchedule({
      ...minimal,
      track: 'Concurso',
      blocks: [{ title: 'S1', lessons: [
        { title: 'A', subject: 'X', priority: 'Alta' },
        { title: 'B', subject: 'X', priority: 'urgente' },
      ] }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.schedule.track).toBe('concurso');
    const [a, b] = lessonsOf(result.schedule);
    expect(a.priority).toBe('high');
    expect(b.priority).toBeUndefined();
    expect(result.warnings.map(w => w.path)).toContain('$.blocks[0].lessons[1].priority');
  });

  it('rejects duplicate explicit lesson ids but disambiguates generated ones', () => {
    const dupExplicit = parseSchedule({ ...minimal, blocks: [{ title: 'S', lessons: [
      { id: 'a1', title: 'A', subject: 'X' }, { id: 'a1', title: 'B', subject: 'X' },
    ] }] });
    expect(dupExplicit.ok).toBe(false);

    const dupGenerated = parseSchedule({ ...minimal, blocks: [{ title: 'S', lessons: [
      { title: 'Revisão', subject: 'X' }, { title: 'Revisão', subject: 'X' },
    ] }] });
    expect(dupGenerated.ok).toBe(true);
    if (!dupGenerated.ok) return;
    expect(lessonsOf(dupGenerated.schedule).map(l => l.id)).toEqual(['s-x-revisao', 's-x-revisao-2']);
  });

  it('rejects unknown versions and inverted date ranges', () => {
    expect(parseSchedule({ ...minimal, version: 2 }).ok).toBe(false);
    const inverted = parseSchedule({ ...minimal, startDate: '2027-03-01', endDate: '2027-02-01' });
    expect(inverted.ok).toBe(false);
  });

  it('drops unsafe links and non-scalar extras with a warning', () => {
    const result = parseSchedule({ ...minimal, blocks: [{ title: 'S', lessons: [{
      title: 'A', subject: 'X', link: 'javascript:alert(1)', extra: { cor: 'Azul', temaId: 4, nested: { a: 1 } },
    }] }] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const lesson = lessonsOf(result.schedule)[0];
    expect(lesson.link).toBeUndefined();
    expect(lesson.extra).toEqual({ cor: 'Azul', temaId: 4 });
    expect(result.warnings.length).toBe(2);
  });

  it('accepts the example file shipped in docs', async () => {
    const { readFile } = await import('node:fs/promises');
    const example = JSON.parse(await readFile('docs/cronograma-exemplo.json', 'utf8'));
    const result = parseSchedule(example);
    expect(result.ok ? [] : result.errors).toEqual([]);
    expect(result.ok && result.warnings).toEqual([]);
  });
});

describe('ids safe for Firestore', () => {
  it('rewrites unsafe explicit ids and keeps lesson keys within the rules limit', async () => {
    const { lessonKey } = await import('./toEntities');
    const long = 'x'.repeat(250);
    const result = parseSchedule({
      id: 'curso/2027 turma A',
      title: 'Curso',
      blocks: [{ id: '../semana', title: 'S1', lessons: [
        { id: 'aula/01', title: 'A', subject: 'X' },
        { id: long, title: 'B', subject: 'X' },
      ] }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { schedule } = result;
    expect(schedule.id).toBe('curso-2027-turma-a');
    expect(schedule.blocks[0].id).toBe('semana');
    const ids = lessonsOf(schedule).map(l => l.id);
    expect(ids[0]).toBe('aula-01');
    expect(ids[1]).toHaveLength(80);
    expect(result.warnings.filter(w => w.path.endsWith('.id'))).toHaveLength(4);
    for (const id of ids) {
      const key = lessonKey(schedule.id, id);
      expect(key.length).toBeLessThanOrEqual(300);
      expect(key).not.toContain('/');
    }
  });

  it('keeps safe explicit ids untouched', () => {
    const result = parseSchedule({ id: 'trf-2027_v2.1', title: 'T', blocks: [{ title: 'S', lessons: [{ id: 'DC.01', title: 'A', subject: 'X' }] }] });
    expect(result.ok && result.schedule.id).toBe('trf-2027_v2.1');
    expect(result.ok && lessonsOf(result.schedule)[0].id).toBe('DC.01');
  });
});
