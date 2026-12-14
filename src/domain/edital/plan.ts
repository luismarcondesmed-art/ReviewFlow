import { addDays, weekday } from '../dates';
import type { LocalDate, WeeklyMinutes } from '../entities';
import { SCHEDULE_FORMAT, SCHEDULE_VERSION, type SchedulePriority, type StudySchedule, slug } from '../schedule/format';
import type { EditalSubject, EditalTopic } from './parse';

// Turns an edital tree into a dated plan. New topics fill the free time of each study day after the
// time reserved for FSRS-7 reviews; disciplines are interleaved (not one after the other), with more
// important ones coming up more often, so the first pass covers the whole edital evenly.

/** Share of each day kept for reviews; grows as more topics are seen, so an average is used. */
export const REVIEW_SHARE = 0.3;

const WEIGHT: Record<SchedulePriority, number> = { essential: 3, high: 2, medium: 1.5, low: 1, optional: 0.6 };
const RANK: Record<SchedulePriority, number> = { essential: 0, high: 1, medium: 2, low: 3, optional: 4 };

export interface PlannedTopic { subject: EditalSubject; topic: EditalTopic }

/**
 * Weighted interleaving: each discipline advances by 1/weight per topic taken, and the one with the
 * smallest position goes next. Within a discipline, important topics first, otherwise edital order.
 */
export function orderTopics(subjects: EditalSubject[]): PlannedTopic[] {
  const queues = subjects.filter(s => s.topics.length).map(s => ({
    subject: s,
    topics: s.topics.map((t, i) => ({ t, i })).sort((a, b) => RANK[a.t.priority] - RANK[b.t.priority] || a.i - b.i).map(x => x.t),
    // Start half a step in, so heavier disciplines also come first.
    position: 0.5 / WEIGHT[s.priority],
    step: 1 / WEIGHT[s.priority],
  }));
  const out: PlannedTopic[] = [];
  while (queues.some(q => q.topics.length)) {
    const next = queues.filter(q => q.topics.length).reduce((a, b) => (b.position < a.position ? b : a));
    const topic = next.topics.shift();
    if (topic) out.push({ subject: next.subject, topic });
    next.position += next.step;
  }
  return out;
}

export interface DayCapacity { weeklyMinutes: WeeklyMinutes; reviewShare?: number }

/**
 * Places items with a duration on study days from `start`, in order. A day takes an item while at least
 * half of it still fits, so short study days are not skipped forever. Returns one date per item.
 */
export function placeOnDays(durations: number[], start: LocalDate, capacity: DayCapacity, limitDays = 3650): LocalDate[] {
  const share = 1 - (capacity.reviewShare ?? REVIEW_SHARE);
  const free = (d: LocalDate) => Math.round(capacity.weeklyMinutes[weekday(d)] * share);
  if (capacity.weeklyMinutes.every(m => m <= 0)) return [];
  const dates: LocalDate[] = [];
  let day = start;
  let left = free(day);
  let guard = 0;
  for (const minutes of durations) {
    while (left < minutes / 2 && guard++ < limitDays) {
      day = addDays(day, 1);
      left = free(day);
    }
    dates.push(day);
    left -= minutes;
  }
  return dates;
}

export interface EditalPlanOptions {
  title: string;
  source?: string;
  start: LocalDate;
  examDate?: LocalDate;
  /** Weeks before the exam reserved for reviews and questions only (reta final). */
  finalWeeks: number;
  minutesPerTopic: number;
  capacity: DayCapacity;
}

export interface EditalPlan {
  schedule: StudySchedule;
  topics: number;
  /** Last day of the first pass. */
  firstPassEnd?: LocalDate;
  /** Day the reta final starts (exam date minus finalWeeks). */
  target?: LocalDate;
  fits: boolean;
  /** Topics of low or optional importance: cutting them is the first suggestion when the plan does not fit. */
  cuttable: number;
}

const fmt = (d: LocalDate) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function planEdital(subjects: EditalSubject[], options: EditalPlanOptions): EditalPlan {
  const ordered = orderTopics(subjects);
  const dates = placeOnDays(ordered.map(() => options.minutesPerTopic), options.start, options.capacity);
  const target = options.examDate ? addDays(options.examDate, -7 * options.finalWeeks) : undefined;
  const firstPassEnd = dates.length ? dates[dates.length - 1] : undefined;
  const fits = !target || (firstPassEnd !== undefined && firstPassEnd <= target);

  // Weekly blocks, Monday to Sunday, labelled with their dates.
  const weekStart = (d: LocalDate) => addDays(d, -((weekday(d) + 6) % 7));
  const blocks: StudySchedule['blocks'] = [];
  ordered.forEach(({ subject, topic }, i) => {
    const date = dates[i];
    const ws = date ? weekStart(date) : 'sem-data';
    let block = blocks[blocks.length - 1];
    if (!block || block.startDate !== (date ? ws : undefined)) {
      const n = blocks.length + 1;
      block = date
        ? { id: `semana-${n}`, title: `Semana ${n} · ${fmt(ws)} a ${fmt(addDays(ws, 6))}`, week: n, startDate: ws, endDate: addDays(ws, 6), lessons: [] }
        : { id: 'sem-data', title: 'Sem data', lessons: [] };
      blocks.push(block);
    }
    block.lessons.push({
      id: topic.id, title: topic.title, subject: subject.name, durationMinutes: options.minutesPerTopic, priority: topic.priority,
      ...(date ? { date } : {}), ...(topic.group ? { tags: [topic.group.slice(0, 60)] } : {}),
    });
  });

  const schedule: StudySchedule = {
    format: SCHEDULE_FORMAT, version: SCHEDULE_VERSION,
    id: slug('edital', options.title).slice(0, 60).replace(/-+$/, ''),
    title: options.title,
    ...(options.source ? { source: options.source } : {}),
    startDate: options.start,
    ...(firstPassEnd ? { endDate: firstPassEnd } : {}),
    ...(options.examDate ? { examDate: options.examDate } : {}),
    blocks,
    extra: { kind: 'edital', finalWeeks: options.finalWeeks, minutesPerTopic: options.minutesPerTopic },
  };
  return {
    schedule, topics: ordered.length, firstPassEnd, target, fits,
    cuttable: ordered.filter(o => o.topic.priority === 'low' || o.topic.priority === 'optional').length,
  };
}

/** Pending lessons keep their order and get new dates from `start`, after a delay or a change in hours. */
export function replanDates(lessons: { id: string; durationMinutes?: number }[], start: LocalDate, capacity: DayCapacity, fallbackMinutes = 60) {
  const dates = placeOnDays(lessons.map(l => l.durationMinutes ?? fallbackMinutes), start, capacity);
  return new Map(lessons.map((l, i) => [l.id, dates[i]]));
}

export interface Coverage { subjectId: string; done: number; total: number }

/**
 * Seen / missing per discipline and overall. The overall share is weighted by importance, so finishing an
 * essential topic counts more than an optional one.
 */
export function coverage(lessons: { subjectId: string; status: string; priority?: SchedulePriority }[]) {
  const bySubject = new Map<string, Coverage>();
  let weightDone = 0;
  let weightAll = 0;
  for (const l of lessons) {
    if (l.status === 'skipped') continue;
    const c = bySubject.get(l.subjectId) ?? { subjectId: l.subjectId, done: 0, total: 0 };
    const w = WEIGHT[l.priority ?? 'medium'];
    c.total++;
    weightAll += w;
    if (l.status === 'done') { c.done++; weightDone += w; }
    bySubject.set(l.subjectId, c);
  }
  return {
    subjects: [...bySubject.values()].sort((a, b) => a.done / a.total - b.done / b.total || b.total - a.total),
    weighted: weightAll ? weightDone / weightAll : 0,
  };
}
