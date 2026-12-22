import { composeNotice, isPushEndpoint, localIn, nextReminderAt, type Notice, type PushDevice, type ReminderDigest, slotAt } from '../../src/domain/reminders.js';

// The reminder run, without Firestore or Web Push details (they are passed in), so it can be tested.

/** A device as read, with the version it had, for conditional writes. */
export interface StoredDevice { id: string; device: PushDevice; version: unknown }

export interface ReminderStore {
  /** Devices with nextAt <= now, oldest first. */
  due(now: number, limit: number): Promise<StoredDevice[]>;
  digest(uid: string): Promise<ReminderDigest | undefined>;
  /** Moves nextAt only if the document is still at `version`; the new version, or undefined if it changed. */
  reschedule(row: StoredDevice, nextAt: number): Promise<{ version: unknown } | undefined>;
  /** Deletes only if still at `version` (the app may have subscribed again meanwhile). */
  remove(row: StoredDevice): Promise<void>;
}

export type SendResult = 'sent' | 'gone' | 'failed';
export type SendPush = (device: PushDevice, notice: Notice) => Promise<SendResult>;

export interface RunSummary { sent: number; quiet: number; late: number; removed: number; failed: number; skipped: number }

const PAGE = 100;
const PARALLEL = 20;
/** A reminder this late (an outage, say) is dropped instead of arriving in the middle of the night. */
const TOO_LATE_MS = 3 * 3_600_000;
const DAY_MS = 86_400_000;

export async function runReminders(store: ReminderStore, send: SendPush, now: number, deadline = now + 45_000, clock: () => number = Date.now): Promise<RunSummary> {
  const summary: RunSummary = { sent: 0, quiet: 0, late: 0, removed: 0, failed: 0, skipped: 0 };
  const digests = new Map<string, Promise<ReminderDigest | undefined>>();
  const digestOf = (uid: string) => {
    let d = digests.get(uid);
    if (!d) { d = store.digest(uid); digests.set(uid, d); }
    return d;
  };

  const handle = async (row: StoredDevice): Promise<keyof RunSummary> => {
    const { device } = row;
    if (!isPushEndpoint(device.endpoint)) { await store.remove(row); return 'removed'; }
    let next: number | undefined;
    let slot: ReturnType<typeof slotAt>;
    let today = '';
    try {
      next = nextReminderAt(device, device.timezone, now);
      slot = slotAt(device, device.timezone, device.nextAt);
      today = localIn(now, device.timezone).date;
    } catch { /* invalid time zone or time: look again tomorrow */ }
    // Claim before sending: if the platform delivers this run twice, only one of them gets past here.
    const claimed = await store.reschedule(row, next ?? now + DAY_MS);
    if (!claimed) return 'skipped';
    if (!slot) return 'quiet';
    if (now - device.nextAt > TOO_LATE_MS) return 'late';
    const digest = await digestOf(device.uid);
    const notice = digest && composeNotice(digest, slot.kinds, today);
    if (!notice) return 'quiet';
    const result = await send(device, notice);
    if (result === 'gone') { await store.remove({ ...row, version: claimed.version }); return 'removed'; }
    return result;
  };

  while (clock() < deadline) {
    const rows = await store.due(now, PAGE);
    for (let i = 0; i < rows.length && clock() < deadline; i += PARALLEL) {
      const done = await Promise.all(rows.slice(i, i + PARALLEL).map(row => handle(row).catch(error => {
        console.error('[push] device failed', error instanceof Error ? error.message : error);
        return 'failed' as const;
      })));
      for (const key of done) summary[key] += 1;
    }
    // A page where something failed could come back unchanged: leave it for the next run.
    if (rows.length < PAGE || summary.failed > 0) break;
  }
  return summary;
}
