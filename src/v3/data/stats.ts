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

/** Longest run of consecutive active days. */
export function bestStreak(days: Set<LocalDate>) {
  let best = 0;
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue; // Not the start of a run.
    let length = 1;
    while (days.has(addDays(day, length)) && length < 3650) length += 1;
    best = Math.max(best, length);
  }
  return best;
}

/** Minutes per week (Monday first) for the last `weeks` weeks, oldest first, ending this week. */
export function weeklyTotals(activity: Pick<Activity, 'lessons' | 'sessions'>, today: LocalDate, weeks = 8) {
  const monday = currentWeek(today)[0];
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(monday, -7 * (weeks - 1 - i));
    let minutes = 0;
    for (let d = 0; d < 7; d++) {
      const day = addDays(start, d);
      if (day <= today) minutes += minutesOn(day, activity);
    }
    return { start, minutes };
  });
}

/** Active days and minutes in the last `days` days (today included). */
export function consistency(activity: Activity, today: LocalDate, days = 30) {
  const active = activeDays(activity);
  let studied = 0;
  let minutes = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(today, -i);
    if (active.has(day)) studied += 1;
    minutes += minutesOn(day, activity);
  }
  return { studied, minutes, perStudyDay: studied ? Math.round(minutes / studied) : 0 };
}

/** Minutes per subject since `since` (sessions, plus done lessons that were not logged as a session). */
export function minutesBySubject({ lessons, sessions }: Pick<Activity, 'lessons' | 'sessions'>, since: LocalDate) {
  const totals = new Map<string, number>();
  const add = (id: string | undefined, m: number) => { if (id && m > 0) totals.set(id, (totals.get(id) ?? 0) + m); };
  const lessonById = new Map(lessons.map(l => [l.id, l]));
  const logged = new Set<string>();
  for (const s of sessions) {
    if (s.date < since) continue;
    if (s.lessonId) logged.add(s.lessonId);
    add(s.subjectId ?? (s.lessonId ? lessonById.get(s.lessonId)?.subjectId : undefined), s.minutes);
  }
  for (const l of lessons) {
    if (l.status !== 'done' || !l.doneAt || logged.has(l.id) || localDate(new Date(l.doneAt)) < since) continue;
    add(l.subjectId, l.durationMinutes ?? 0);
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}
