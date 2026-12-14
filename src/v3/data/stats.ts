import { addDays, localDate, weekday } from '../../domain/dates';
import type { Exam, Lesson, LocalDate, Profile, Review, StudySession } from '../../domain/entities';

// Pure numbers behind the Hoje widgets and Progresso. Everything is keyed by local date.

export interface Activity { lessons: Lesson[]; sessions: StudySession[]; reviews: Review[] }

/** Days with any study activity: a lesson completed, a session logged or a review done. */
export function activeDays({ lessons, sessions, reviews }: Activity): Set<LocalDate> {
  const days = new Set<LocalDate>();
  for (const l of lessons) if (l.status === 'done' && l.doneAt) days.add(localDate(new Date(l.doneAt)));
  for (const s of sessions) days.add(s.date);
  for (const r of reviews) days.add(r.date);
  return days;
}

/** Consecutive active days ending today, or yesterday when today has nothing yet. */
export function streak(days: Set<LocalDate>, today: LocalDate) {
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day) && count < 3650) { count += 1; day = addDays(day, -1); }
  return count;
}

/** The seven days of the current week, Monday first (the Brazilian study week). */
export function currentWeek(today: LocalDate): LocalDate[] {
  const offset = (weekday(today) + 6) % 7;
  const monday = addDays(today, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Minutes studied on a day: logged sessions, or the planned length of lessons completed that day. */
export function minutesOn(day: LocalDate, { lessons, sessions }: Pick<Activity, 'lessons' | 'sessions'>) {
  const logged = sessions.filter(s => s.date === day).reduce((sum, s) => sum + s.minutes, 0);
  const loggedLessons = new Set(sessions.filter(s => s.date === day && s.lessonId).map(s => s.lessonId));
  const fromLessons = lessons
    .filter(l => l.status === 'done' && l.doneAt && localDate(new Date(l.doneAt)) === day && !loggedLessons.has(l.id))
    .reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);
  return logged + fromLessons;
}

export const availableOn = (day: LocalDate, profile: Profile | undefined) => profile?.weeklyMinutes[weekday(day)] ?? 0;

/** Planned minutes per day for the next `days` days, for the "carga futura" chart. */
export function upcomingLoad(lessons: Lesson[], today: LocalDate, days = 7) {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i);
    const own = lessons.filter(l => l.date === date);
    return {
      date,
      planned: own.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0),
      count: own.length,
      done: own.filter(l => l.status === 'done').length,
    };
  });
}

/** Pending lessons scheduled before today. */
export const overdue = (lessons: Lesson[], today: LocalDate) =>
  lessons.filter(l => l.status === 'pending' && l.date !== undefined && l.date < today);

export const examScore = (e: Exam) => (e.total > 0 ? Math.round((e.correct / e.total) * 100) : 0);

export const latestExam = (exams: Exam[]) => [...exams].sort((a, b) => b.date.localeCompare(a.date))[0];

/** Rough time for one topic review (questions plus reading the notes); only used to estimate load. */
export const REVIEW_MINUTES = 10;

export interface AgendaDay {
  date: LocalDate;
  lessons: Lesson[];
  /** Topics whose next review falls on this day (overdue ones count on today). */
  reviews: number;
  minutes: number;
  available: number;
}

/**
 * The days of a calendar month laid out Monday-first, padded with the neighbouring months'
 * days so the grid has whole weeks. Load is planned lesson minutes plus estimated review time.
 */
export function agendaMonth(month: string, lessons: Lesson[], dueDates: LocalDate[], today: LocalDate, profile?: Profile): AgendaDay[] {
  const first = `${month}-01`;
  const lead = (weekday(first) + 6) % 7;
  const start = addDays(first, -lead);
  const next = addDays(`${month}-28`, 4).slice(0, 7);
  const lastDay = addDays(`${next}-01`, -1);
  const trail = (7 - ((weekday(lastDay) + 6) % 7) - 1) % 7;
  const end = addDays(lastDay, trail);

  const byDate = new Map<LocalDate, Lesson[]>();
  for (const l of lessons) if (l.date) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l]);
  const reviewsOn = new Map<LocalDate, number>();
  for (const d of dueDates) {
    const day = d < today ? today : d;
    reviewsOn.set(day, (reviewsOn.get(day) ?? 0) + 1);
  }

  const days: AgendaDay[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const own = (byDate.get(d) ?? []).sort((a, b) => a.order - b.order);
    const reviews = reviewsOn.get(d) ?? 0;
    const pending = own.filter(l => l.status !== 'done');
    days.push({
      date: d, lessons: own, reviews,
      minutes: pending.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0) + reviews * REVIEW_MINUTES,
      available: availableOn(d, profile),
    });
  }
  return days;
}

/** "light" up to 80% of the time available, "full" up to 110%, then "over"; "off" when nothing is planned. */
export function loadLevel(day: Pick<AgendaDay, 'minutes' | 'available'>): 'off' | 'light' | 'full' | 'over' {
  if (day.minutes <= 0) return 'off';
  if (day.available <= 0) return 'over';
  const ratio = day.minutes / day.available;
  return ratio <= 0.8 ? 'light' : ratio <= 1.1 ? 'full' : 'over';
}
