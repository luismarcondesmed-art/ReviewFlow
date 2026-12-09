// ReviewFlow study schedule format, version 1.
// This is the contract for presets, user-built schedules and JSON produced by an AI from
// class timetables (prints/PDFs). Keys are English and stable; user-facing docs are in
// docs/FORMATO-CRONOGRAMA.md, with a valid example in docs/cronograma-exemplo.json.

export const SCHEDULE_FORMAT = 'reviewflow.schedule';
export const SCHEDULE_VERSION = 1;

export const PRIORITIES = ['essential', 'high', 'medium', 'low', 'optional'] as const;
export type SchedulePriority = typeof PRIORITIES[number];

export const TRACKS = ['concurso', 'residencia', 'graduacao', 'vestibular', 'idiomas', 'outro'] as const;
export type ScheduleTrack = typeof TRACKS[number];

/** Source-specific data kept verbatim (e.g. a course's colour code or an exam theme id). */
export type ScheduleExtra = Record<string, string | number | boolean>;

export interface ScheduleLesson {
  /** Stable id. Progress and review topics point at it, so it must never change. */
  id: string;
  title: string;
  subject: string;
  /** Broad area, e.g. "Clínica", "Exatas", "Direito Constitucional". */
  area?: string;
  teacher?: string;
  /** Planned day, YYYY-MM-DD. */
  date?: string;
  durationMinutes?: number;
  priority?: SchedulePriority;
  tags?: string[];
  notes?: string;
  link?: string;
  extra?: ScheduleExtra;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  /** Week number in the plan; 0 means continuous study across the whole plan. */
  week?: number;
  startDate?: string;
  endDate?: string;
  lessons: ScheduleLesson[];
}

export interface StudySchedule {
  format: typeof SCHEDULE_FORMAT;
  version: typeof SCHEDULE_VERSION;
  id: string;
  title: string;
  description?: string;
  /** Where it came from: course, exam board, edital, teacher. */
  source?: string;
  track?: ScheduleTrack;
  startDate?: string;
  endDate?: string;
  examDate?: string;
  blocks: ScheduleBlock[];
  extra?: ScheduleExtra;
}

export const lessonsOf = (schedule: StudySchedule) => schedule.blocks.flatMap(block => block.lessons);

/** Ids become Firestore document ids (lessons are `{schedule}~{lesson}`), so they stay short and plain. */
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/;

/** Deterministic slug used for ids that the source did not provide (always matches SAFE_ID). */
export function slug(...parts: (string | number | undefined)[]) {
  return parts.filter(p => p !== undefined && p !== '').join('-')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80).replace(/-+$/, '') || 'item';
}
