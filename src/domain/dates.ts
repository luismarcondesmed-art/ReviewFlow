import type { LocalDate } from './entities';

/** YYYY-MM-DD in the device's time zone (never UTC, which shifts the day in Brazil at night). */
export function localDate(at: Date = new Date()): LocalDate {
  const y = at.getFullYear();
  const m = String(at.getMonth() + 1).padStart(2, '0');
  const d = String(at.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
