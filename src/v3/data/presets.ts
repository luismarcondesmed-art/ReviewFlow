import { addDays, weekday } from '../../domain/dates';
import type { LocalDate, WeeklyMinutes } from '../../domain/entities';
import { SCHEDULE_FORMAT, SCHEDULE_VERSION, type SchedulePriority, type ScheduleTrack, slug } from '../../domain/schedule/format';
import type { ScheduleItem } from '../../types';

// The ready-made schedules of 2.0, converted to the 3.0 format when the student adds one. The data files
// are large and stay in their own chunks (services/*Schedule.ts), loaded only on demand.

export interface Preset {
  code: string;
  title: string;
  description: string;
  source: string;
  track: ScheduleTrack;
  tint: string;
  load: () => Promise<ScheduleItem[]>;
}

export const PRESETS: Preset[] = [
  {
    code: 'medcof', title: 'Extensivo Medcof', description: 'Residência médica, em blocos com cores de prioridade.',
    source: 'Medcof', track: 'residencia', tint: 'var(--subject-1)',
    load: () => import('../../services/medcofSchedule').then(m => m.MEDCOF_SCHEDULE),
  },
  {
    code: 'medreview', title: 'MedReview', description: 'Residência médica, revisão por blocos.',
    source: 'MedReview', track: 'residencia', tint: 'var(--subject-3)',
    load: () => import('../../services/medreviewSchedule').then(m => m.MEDREVIEW_SCHEDULE),
  },
  {
    code: 'estrategia', title: 'Estratégia MED', description: 'Residência médica por disciplina e grande área.',
    source: 'Estratégia MED', track: 'residencia', tint: 'var(--subject-2)',
    load: () => import('../../services/estrategiaSchedule').then(m => m.ESTRATEGIA_SCHEDULE),
  },
  {
    code: 'fafipa', title: 'Concurso FAFIPA — Médico', description: '56 temas do edital (ESF/Clínico Geral), com semanas de foco.',
    source: 'FAFIPA', track: 'concurso', tint: 'var(--subject-4)',
    load: () => import('../../services/fafipaSchedule').then(m => m.FAFIPA_SCHEDULE),
  },
];

/** 2.0 colour legend: Azul "ver primeiro", Verde alta, Amarelo média, Vermelho baixa; Roxo is extra material. */
const PRIORITY_BY_COLOUR: Record<string, SchedulePriority> = {
  Azul: 'essential', Verde: 'high', Amarelo: 'medium', Vermelho: 'low', Roxo: 'optional',
};

/**
 * Dates for lessons in order: `perDay` lessons on each day that has study time in the profile,
 * starting at `start`. Days with zero minutes are skipped (all days count if the week is empty).
 */
export function distributeDates(count: number, start: LocalDate, perDay: number, weeklyMinutes?: WeeklyMinutes): LocalDate[] {
  const studies = (d: LocalDate) => !weeklyMinutes || weeklyMinutes.every(m => m === 0) || weeklyMinutes[weekday(d)] > 0;
  const dates: LocalDate[] = [];
  let day = start;
  while (!studies(day)) day = addDays(day, 1);
  let used = 0;
  for (let i = 0; i < count; i++) {
    if (used === perDay) {
      used = 0;
      do day = addDays(day, 1); while (!studies(day));
    }
    dates.push(day);
    used += 1;
  }
  return dates;
}

const blockTitle = (bloco: string) => (/^\d+$/.test(bloco) ? `Bloco ${bloco}` : bloco);

/** Builds a schedule file (validated by parseSchedule before import) from a 2.0 preset. */
export function presetToSchedule(preset: Preset, items: ScheduleItem[], plan?: { start: LocalDate; perDay: number; weeklyMinutes?: WeeklyMinutes }) {
  const dates = plan ? distributeDates(items.length, plan.start, Math.max(1, plan.perDay), plan.weeklyMinutes) : [];
  const blocks: { id: string; title: string; week?: number; lessons: Record<string, unknown>[] }[] = [];
  items.forEach((item, i) => {
    const id = slug(item.bloco);
    let block = blocks.find(b => b.id === id);
    if (!block) {
      block = { id, title: blockTitle(item.bloco), week: item.semana, lessons: [] };
      blocks.push(block);
    }
    const extra: Record<string, string | number> = {};
    if (item.importancia) extra.importancia = item.importancia;
    if (item.grupo) extra.grupo = item.grupo;
    if (item.temaId !== undefined) extra.temaId = item.temaId;
    block.lessons.push({
      title: item.aula,
      subject: item.disciplina,
      area: item.grandeArea || undefined,
      teacher: item.professor || undefined,
      priority: item.importancia ? PRIORITY_BY_COLOUR[item.importancia] : undefined,
      notes: item.conteudo || undefined,
      date: dates[i],
      extra: Object.keys(extra).length ? extra : undefined,
    });
  });
  return {
    format: SCHEDULE_FORMAT, version: SCHEDULE_VERSION,
    id: `preset-${preset.code}`, title: preset.title, description: preset.description,
    source: preset.source, track: preset.track, blocks,
  };
}
