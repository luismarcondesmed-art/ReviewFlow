import type { Lesson, Schedule, ScheduleOrigin } from '../entities';
import type { StudySchedule } from './format';

export const lessonKey = (scheduleId: string, sourceId: string) => `${scheduleId}/${sourceId}`;

export interface ScheduleImport {
  schedule: Schedule;
  /** Lessons to write (new, changed or tombstoned). */
  lessons: Lesson[];
  stats: { added: number; updated: number; removed: number; kept: number };
}

/**
 * Turns a validated schedule file into rows. When the same schedule is imported again, lessons keep
 * their progress (status, doneAt, createdAt); lessons that left the file are tombstoned, not erased.
 */
export function scheduleToEntities(
  file: StudySchedule,
  options: { now: number; origin: ScheduleOrigin; existing?: { schedule?: Schedule; lessons: Lesson[] } },
): ScheduleImport {
  const { now, origin } = options;
  const previous = options.existing?.schedule;
  const previousLessons = new Map((options.existing?.lessons ?? []).map(l => [l.id, l]));

  const schedule: Schedule = strip({
    id: file.id,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    title: file.title,
    description: file.description,
    source: file.source,
    track: file.track,
    origin: previous?.origin ?? origin,
    startDate: file.startDate,
    endDate: file.endDate,
    examDate: file.examDate,
    blocks: file.blocks.map(({ lessons: _lessons, ...block }) => block),
    extra: file.extra,
  });

  const stats = { added: 0, updated: 0, removed: 0, kept: 0 };
  const lessons: Lesson[] = [];
  const seen = new Set<string>();
  let order = 0;
  for (const block of file.blocks) {
    for (const source of block.lessons) {
      const id = lessonKey(file.id, source.id);
      seen.add(id);
      const old = previousLessons.get(id);
      const { id: sourceId, ...content } = source;
      const next: Lesson = strip({
        ...content,
        id, sourceId, scheduleId: file.id, blockId: block.id, order: order++,
        status: old && !old.deleted ? old.status : 'pending',
        doneAt: old && !old.deleted ? old.doneAt : undefined,
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
      });
      if (!old || old.deleted) { stats.added++; lessons.push(next); }
      else if (sameContent(old, next)) stats.kept++;
      else { stats.updated++; lessons.push(next); }
    }
  }
  for (const old of previousLessons.values()) {
    if (seen.has(old.id) || old.deleted) continue;
    stats.removed++;
    lessons.push({ ...old, deleted: true, updatedAt: now });
  }
  return { schedule, lessons, stats };
}

function sameContent(a: Lesson, b: Lesson) {
  const { updatedAt: _a, ...left } = a;
  const { updatedAt: _b, ...right } = b;
  return JSON.stringify(sortKeys(left)) === JSON.stringify(sortKeys(right));
}

const sortKeys = (value: object) => Object.fromEntries(Object.entries(value).sort(([x], [y]) => x.localeCompare(y)));

function strip<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}
