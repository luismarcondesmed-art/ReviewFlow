// Reminders with the app closed (Web Push): what both the app and the server need to agree on. The app
// writes one PushDevice per device and one ReminderDigest per account; the server (api/push/send.ts)
// only reads those, so it never loads the study data nor runs FSRS.
// Imported by Vercel functions as native ES modules, hence the .js extension.

import { addDays } from './dates.js';
import type { LocalDate } from './entities.js';

export type ReminderKind = 'reviews' | 'lessons' | 'streak';
export const REMINDER_KINDS: readonly ReminderKind[] = ['reviews', 'lessons', 'streak'];

export interface ReminderPrefs {
  /** Local time, HH:MM. */
  time: string;
  kinds: ReminderKind[];
}
export const DEFAULT_REMINDERS: ReminderPrefs = { time: '19:00', kinds: ['reviews', 'lessons', 'streak'] };

/** pushDevices/{uid}~{deviceId} */
export interface PushDevice extends ReminderPrefs {
  uid: string;
  deviceId: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  /** IANA name, e.g. America/Sao_Paulo. */
  timezone: string;
  /** When the server must look at this device next (epoch ms). */
  nextAt: number;
  updatedAt: number;
}

/** reminderDigests/{uid}: numbers per day, index 0 = `from`, so they stay right if the app is not opened. */
export interface ReminderDigest {
  uid: string;
  from: LocalDate;
  /** Topics due up to each day. */
  due: number[];
  /** Flashcards due up to each day. */
  cards: number[];
  /** Lessons still pending from before each day. */
  late: number[];
  streak: number;
  lastActive: LocalDate | '';
  updatedAt: number;
}
/** Days covered by a digest. Someone away for longer stops being reminded. */
export const DIGEST_DAYS = 30;

export interface Notice { title: string; body: string; url: string }

export const deviceDocId = (uid: string, deviceId: string) => `${uid}~${deviceId}`;

/** A streak can only be "at risk" late in the day: with an earlier reminder it gets its own, at this time. */
export const STREAK_TIME = '20:30';
const EVENING = '18:00';

export interface Slot { time: string; kinds: ReminderKind[] }

/** The moments of the day a device is reminded: one, or two when the streak needs its own. */
export function slotsOf({ time, kinds }: ReminderPrefs): Slot[] {
  const main = kinds.filter(k => k !== 'streak');
  const evening = time >= EVENING ? time : STREAK_TIME;
  if (!kinds.includes('streak')) return main.length ? [{ time, kinds: main }] : [];
  if (!main.length) return [{ time: evening, kinds: ['streak'] }];
  if (evening === time) return [{ time, kinds: [...main, 'streak'] }];
  return [{ time, kinds: main }, { time: evening, kinds: ['streak'] }];
}

/** Local date and time of an instant in a time zone. */
export function localIn(at: number, timezone: string): { date: LocalDate; time: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(at);
  const p = (type: string) => parts.find(x => x.type === type)?.value ?? '';
  return { date: `${p('year')}-${p('month')}-${p('day')}`, time: `${p('hour')}:${p('minute')}` };
}

/** The instant of a local date and time in a time zone (daylight saving included). */
export function zonedInstant(date: LocalDate, time: string, timezone: string): number {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let at = wanted;
  // Correct by the zone's offset; the second pass settles days when the offset changes.
  for (let i = 0; i < 2; i++) {
    const seen = localIn(at, timezone);
    at += wanted - Date.parse(`${seen.date}T${seen.time}:00Z`);
  }
  return at;
}

/** First reminder moment strictly after `after`. */
export function nextReminderAt(prefs: ReminderPrefs, timezone: string, after: number): number | undefined {
  const today = localIn(after, timezone).date;
  const times = [today, addDays(today, 1), addDays(today, 2)]
    .flatMap(day => slotsOf(prefs).map(s => zonedInstant(day, s.time, timezone)))
    .filter(at => at > after);
  return times.length ? Math.min(...times) : undefined;
}

/** The slot a due device is in: the last one that started by then. */
export function slotAt(prefs: ReminderPrefs, timezone: string, at: number): Slot | undefined {
  const { time } = localIn(at, timezone);
  return slotsOf(prefs).filter(s => s.time <= time).sort((a, b) => b.time.localeCompare(a.time))[0];
}

const dayIndex = (from: LocalDate, day: LocalDate) => Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What to say on a day, or undefined when there is nothing to do. */
export function composeNotice(digest: ReminderDigest, kinds: readonly ReminderKind[], today: LocalDate): Notice | undefined {
  const i = Math.max(0, dayIndex(digest.from, today));
  if (!(i < digest.due.length)) return undefined;
  const parts: Notice[] = [];
  if (kinds.includes('reviews')) {
    const due = digest.due[i] ?? 0;
    const cards = digest.cards[i] ?? 0;
    if (due > 0) parts.push({ title: `${count(due, 'revisão', 'revisões')} para hoje`, body: 'Comece pela mais atrasada.', url: '/revisar' });
    if (cards > 0) parts.push({ title: `${count(cards, 'flashcard', 'flashcards')} para hoje`, body: 'Uma sessão curta já ajuda.', url: '/flashcards' });
  }
  if (kinds.includes('lessons')) {
    const late = digest.late[i] ?? 0;
    if (late > 0) parts.push({ title: count(late, 'aula atrasada', 'aulas atrasadas'), body: 'Dá para redistribuir no plano.', url: '/cronograma' });
  }
  if (kinds.includes('streak') && digest.streak >= 2 && digest.lastActive === addDays(today, -1)) {
    parts.push({ title: `Sequência de ${digest.streak} dias em risco`, body: 'Estude um pouco hoje para não perder.', url: '/hoje' });
  }
  const [first, ...rest] = parts;
  if (!first) return undefined;
  return rest.length ? { ...first, body: rest.map(p => p.title).join(' · ') } : first;
}

// Chrome and most Chromium browsers; Firefox; Edge on Windows; Safari; Helium (it runs its own service).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/, /^push\.helium\.computer$/];

/** Only the browsers' own push services: the endpoint comes from the client and the server calls it. */
export function isPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && !url.username && PUSH_HOSTS.some(h => h.test(url.hostname));
  } catch { return false; }
}
