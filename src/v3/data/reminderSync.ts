import type { StudyRepository } from '../../data/repository';
import { localDate } from '../../domain/dates';
import type { Card, Exam, Lesson, Review, StudySession, Topic } from '../../domain/entities';
import { buildDigest } from './reminderDigest';
import { type Account, refreshReminders, saveDigest } from './reminders';

// Keeps the account's reminder digest in step with what is studied on this device. Loaded only when some
// device of the account has reminders on.

const COLLECTIONS = ['topics', 'cards', 'lessons', 'sessions', 'reviews', 'exams'] as const;
const SETTLE_MS = 2000;
const LAST_KEY = 'rf3-reminder-digest';

export function startReminderSync(account: Account, repo: StudyRepository): () => void {
  const data: { topics: Topic[]; cards: Card[]; lessons: Lesson[]; sessions: StudySession[]; reviews: Review[]; exams: Exam[] } = { topics: [], cards: [], lessons: [], sessions: [], reviews: [], exams: [] };
  const stops: (() => void)[] = [];
  let stopped = false;
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const write = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!dirty || stopped) return;
    dirty = false;
    const uid = account.uid ?? 'local';
    const digest = buildDigest(data, localDate());
    const content = JSON.stringify([uid, digest]);
    try {
      if (localStorage.getItem(LAST_KEY) === content) return;
      localStorage.setItem(LAST_KEY, content);
    } catch { /* writes once more than needed */ }
    saveDigest(account, { uid, ...digest, updatedAt: Date.now() }).catch(error => {
      try { localStorage.removeItem(LAST_KEY); } catch { /* ignore */ }
      console.error('[reviewflow3] reminder digest failed', error);
    });
  };
  const schedule = () => {
    dirty = true;
    // A page in the background only receives changes made elsewhere, and that device writes them.
    if (document.visibilityState === 'hidden') return;
    clearTimeout(timer);
    timer = setTimeout(write, SETTLE_MS);
  };
  const onVisibility = () => {
    // Leaving: do not wait. Coming back: the day may have changed.
    if (document.visibilityState === 'hidden') { if (timer) write(); } else schedule();
  };

  refreshReminders(account, repo).catch(error => console.error('[reviewflow3] refresh reminders failed', error));
  // Only with the server's version of everything: an old local copy would write old numbers.
  void Promise.resolve(repo.confirmed?.([...COLLECTIONS])).then(() => {
    if (stopped) return;
    for (const name of COLLECTIONS) stops.push(repo.watch(name, rows => { (data as Record<string, unknown>)[name] = rows; schedule(); }));
    document.addEventListener('visibilitychange', onVisibility);
    stops.push(() => document.removeEventListener('visibilitychange', onVisibility));
  });
  return () => {
    if (timer) write();
    stopped = true;
    for (const stop of stops) stop();
  };
}
