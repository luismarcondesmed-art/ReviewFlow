import type { LocalDate, Task } from '../../domain/entities';

/**
 * Tasks shown for a day: its own tasks, and on today also the unfinished ones from earlier days
 * (they carry over until done). Pending first, in the order they were added; done ones last.
 */
export function tasksForDay(tasks: Task[], day: LocalDate, today: LocalDate) {
  const shown = tasks.filter(t => t.date === day || (day === today && !t.done && t.date < today));
  return shown.sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date) || a.order - b.order);
}

/** Next `order` for a new task on a day. */
export const nextOrder = (tasks: Task[]) => tasks.reduce((max, t) => Math.max(max, t.order), 0) + 1;
