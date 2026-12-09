import { subjectIdFor, type Lesson, type Schedule, type ScheduleOrigin, type Subject } from '../entities';
import type { StudySchedule } from './format';

export const lessonKey = (scheduleId: string, sourceId: string) => `${scheduleId}~${sourceId}`;

export interface ScheduleImportPlan {
  schedule: Schedule;
  /** Subjects mentioned by the file that do not exist yet. */
  newSubjects: Subject[];
  /** Lessons to write (new or changed). */
  lessons: Lesson[];
  /** Lessons that left the file. */
  removedLessonIds: string[];
  stats: { added: number; updated: number; removed: number; kept: number; newSubjects: number };
}

/**
 * Turns a validated schedule file into writes. When the same schedule is imported again, lessons keep
 * their progress (status, doneAt, createdAt) and unchanged lessons are not rewritten.
 */
export function planScheduleImport(
  file: StudySchedule,
  options: { now: number; origin: ScheduleOrigin; existing?: { schedule?: Schedule; lessons: Lesson[]; subjectIds: Iterable<string> } },
): ScheduleImportPlan {
  const { now, origin } = options;
  const previous = options.existing?.schedule;
  const previousLessons = new Map((options.existing?.lessons ?? []).map(l => [l.id, l]));
  const knownSubjects = new Set(options.existing?.subjectIds ?? []);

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

  const newSubjects: Subject[] = [];
  const stats = { added: 0, updated: 0, removed: 0, kept: 0, newSubjects: 0 };
  const lessons: Lesson[] = [];
  const seen = new Set<string>();
  let order = 0;
  for (const block of file.blocks) {
    for (const source of block.lessons) {
      const subjectId = subjectIdFor(source.subject);
      if (!knownSubjects.has(subjectId)) {
        knownSubjects.add(subjectId);
        newSubjects.push(strip({ id: subjectId, name: source.subject, area: source.area, createdAt: now, updatedAt: now }));
      }
      const id = lessonKey(file.id, source.id);
      seen.add(id);
      const old = previousLessons.get(id);
      const { id: sourceId, subject: _subject, ...content } = source;
      const next: Lesson = strip({
        ...content,
        id, sourceId, subjectId, scheduleId: file.id, blockId: block.id, order: order++,
        status: old?.status ?? 'pending',
        doneAt: old?.doneAt,
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
      });
      if (!old) { stats.added++; lessons.push(next); }
      else if (sameContent(old, next)) stats.kept++;
      else { stats.updated++; lessons.push(next); }
    }
  }
  const removedLessonIds = [...previousLessons.keys()].filter(id => !seen.has(id));
  stats.removed = removedLessonIds.length;
  stats.newSubjects = newSubjects.length;
  return { schedule, newSubjects, lessons, removedLessonIds, stats };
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
