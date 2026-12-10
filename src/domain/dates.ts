import type { LocalDate } from './entities';

/** YYYY-MM-DD in the device's time zone (never UTC, which shifts the day in Brazil at night). */
export function localDate(at: Date = new Date()): LocalDate {
  const y = at.getFullYear();
  const m = String(at.getMonth() + 1).padStart(2, '0');
  const d = String(at.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Calendar arithmetic on local dates (noon avoids daylight-saving edges). */
export function addDays(date: LocalDate, days: number): LocalDate {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** Sunday-based weekday of a local date (0 = Sunday). */
export const weekday = (date: LocalDate) => new Date(`${date}T12:00:00`).getDay();
