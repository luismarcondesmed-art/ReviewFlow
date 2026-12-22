import { addDays } from '../../domain/dates';
import type { Card, LocalDate, Topic } from '../../domain/entities';
import { DIGEST_DAYS, type ReminderDigest } from '../../domain/reminders';
import { type Activity, activeDays, streak } from './stats';

/** How many of the dates fall on or before each of the next days. */
function upTo(dates: LocalDate[], today: LocalDate) {
  return Array.from({ length: DIGEST_DAYS }, (_, i) => {
    const day = addDays(today, i);
    return dates.filter(d => d <= day).length;
  });
}

/** The numbers the server needs to write a reminder on any of the next 30 days (see domain/reminders). */
export function buildDigest(data: Activity & { topics: Topic[]; cards: Card[] }, today: LocalDate): Omit<ReminderDigest, 'uid' | 'updatedAt'> {
  const dueDates = (rows: (Topic | Card)[]) => rows.flatMap(r => (r.memory ? [r.memory.dueAt] : []));
  const pending = data.lessons.flatMap(l => (l.status === 'pending' && l.date ? [addDays(l.date, 1)] : []));
  const days = activeDays(data);
  let lastActive: LocalDate | '' = '';
  for (const d of days) if (d <= today && d > lastActive) lastActive = d;
  return { from: today, due: upTo(dueDates(data.topics), today), cards: upTo(dueDates(data.cards), today), late: upTo(pending, today), streak: streak(days, today), lastActive };
}
