import { FIREBASE_APP_NAME } from '../../data/firestoreRepository';
import type { StudyRepository } from '../../data/repository';
import { defaultProfile, newId, PROFILE_ID } from '../../domain/entities';
import { DEFAULT_REMINDERS, deviceDocId, isPushEndpoint, nextReminderAt, type PushDevice, type ReminderDigest, type ReminderPrefs } from '../../domain/reminders';
import type { RepositoryState } from './RepositoryProvider';

// Reminders on this device: the browser's push subscription, its document in Firestore (which the server
// reads) and the choice kept in localStorage. The numbers in the message come from reminderSync.ts.

/* ── What this device remembers ────────────────────────────────────────── */

export interface ReminderState extends ReminderPrefs {
  on: boolean;
  deviceId: string;
  /** What was last sent to the server; when it no longer matches, the device is registered again. */
  saved?: string;
}
const KEY = 'rf3-reminders';
const listeners = new Set<() => void>();
let cached: ReminderState | undefined;

export function reminderState(): ReminderState {
  if (cached) return cached;
  let stored: Partial<ReminderState> = {};
  try { stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ReminderState>; } catch { /* defaults */ }
  cached = { on: false, deviceId: newId(), ...DEFAULT_REMINDERS, ...stored };
  return cached;
}
function setState(patch: Partial<ReminderState>) {
  cached = { ...reminderState(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(cached)); } catch { /* asked again next visit */ }
  for (const l of listeners) l();
}
export const subscribeReminders = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/* ── Server configuration ──────────────────────────────────────────────── */

let status: Promise<string | undefined> | undefined;
/** The server's public key, or undefined while reminders are not configured (or offline). */
export function pushPublicKey(): Promise<string | undefined> {
  status ??= fetch('/api/push/status')
    .then(r => r.json() as Promise<{ ready?: boolean; publicKey?: string }>)
    .then(s => (s.ready ? s.publicKey : undefined))
    .catch(() => { status = undefined; return undefined; });
  return status;
}

/* ── Browser support ───────────────────────────────────────────────────── */

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export type PushSupport = 'ok' | 'ios-install' | 'unsupported';
/** iPhone and iPad only have push in an app added to the Home Screen. */
export function pushSupport(): PushSupport {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'ok';
  return isIos() ? 'ios-install' : 'unsupported';
}

function keyBytes(key: string) {
  const text = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(text, c => c.charCodeAt(0));
}
const sameKey = (current: ArrayBuffer | null | undefined, wanted: Uint8Array) => {
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === wanted.length && bytes.every((b, i) => b === wanted[i]);
};

const within = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function subscription(publicKey: string) {
  const registration = await within(navigator.serviceWorker.ready, 10_000);
  const key = keyBytes(publicKey);
  const existing = await registration.pushManager.getSubscription();
  if (existing && sameKey(existing.options.applicationServerKey, key)) return existing;
  // Made with another server key: the server could not send to it.
  await existing?.unsubscribe();
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

/* ── Firestore ─────────────────────────────────────────────────────────── */

export type Account = Pick<RepositoryState, 'mode' | 'uid'>;

async function cloud() {
  const [{ getApp }, fs] = await Promise.all([import('firebase/app'), import('firebase/firestore')]);
  // Same instance the repository opened, with its offline queue.
  return { fs, db: fs.getFirestore(getApp(FIREBASE_APP_NAME)) };
}

async function saveDevice(account: Account, device: PushDevice) {
  if (account.mode === 'local') return;
  const { fs, db } = await cloud();
  await within(fs.setDoc(fs.doc(db, 'pushDevices', deviceDocId(device.uid, device.deviceId)), device), 12_000);
}

export async function saveDigest(account: Account, digest: ReminderDigest) {
  if (account.mode === 'local') return;
  const { fs, db } = await cloud();
  await fs.setDoc(fs.doc(db, 'reminderDigests', digest.uid), digest);
}

/** Deletes this device's document; true when the account has no other device with reminders. */
async function deleteDevice(account: Account, deviceId: string) {
  if (account.mode === 'local' || !account.uid) return true;
  const { fs, db } = await cloud();
  await within(fs.deleteDoc(fs.doc(db, 'pushDevices', deviceDocId(account.uid, deviceId))), 12_000);
  const others = await within(fs.getDocsFromServer(fs.query(fs.collection(db, 'pushDevices'), fs.where('uid', '==', account.uid), fs.limit(1))), 12_000);
  if (others.empty) await within(fs.deleteDoc(fs.doc(db, 'reminderDigests', account.uid)), 12_000);
  return others.empty;
}

/* ── Actions ───────────────────────────────────────────────────────────── */

const WEEK_MS = 7 * 86_400_000;

/** The browser subscribed through a push service the server does not send to. */
class UnknownPushService extends Error {}

/**
 * Makes the server's copy match this device. The signature includes the week, so a document the server
 * dropped by mistake comes back in a few days without a write on every visit.
 */
async function register(account: Account, publicKey: string, prefs: ReminderPrefs) {
  const sub = await subscription(publicKey);
  const { endpoint, keys } = sub.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('subscription without keys');
  if (!isPushEndpoint(endpoint)) {
    await sub.unsubscribe();
    throw new UnknownPushService(new URL(endpoint).hostname);
  }
  const uid = account.uid ?? 'local';
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = Date.now();
  const signature = JSON.stringify([uid, endpoint, timezone, prefs.time, prefs.kinds, Math.floor(now / WEEK_MS)]);
  if (reminderState().saved === signature) return;
  const { deviceId } = reminderState();
  const nextAt = nextReminderAt(prefs, timezone, now);
  if (nextAt === undefined) throw new Error('no reminder time');
  await saveDevice(account, { uid, deviceId, endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, time: prefs.time, kinds: prefs.kinds, timezone, nextAt, updatedAt: now });
  setState({ on: true, time: prefs.time, kinds: prefs.kinds, saved: signature });
}

/** Marks the account, so its other devices keep the numbers up to date too. */
async function flagProfile(repo: StudyRepository, value: boolean) {
  const profile = await repo.get('profile', PROFILE_ID);
  if ((profile?.pushReminders ?? false) !== value) repo.put('profile', [{ ...(profile ?? defaultProfile(Date.now())), pushReminders: value }]);
}

export type EnableResult = 'on' | 'denied' | 'dismissed' | 'unknown-service' | 'failed';

/** Call from a tap: the permission question must be the first thing it does. */
export async function enableReminders(account: Account, repo: StudyRepository, publicKey: string): Promise<EnableResult> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'dismissed';
  try {
    setState({ saved: undefined });
    await register(account, publicKey, reminderState());
    await flagProfile(repo, true);
    return 'on';
  } catch (error) {
    console.error('[reviewflow3] enable reminders failed', error);
    return error instanceof UnknownPushService ? 'unknown-service' : 'failed';
  }
}

/** Changes time or kinds; false when the server could not be told (the old choice stays). */
export async function updateReminders(account: Account, publicKey: string, patch: Partial<ReminderPrefs>): Promise<boolean> {
  try {
    const { time, kinds } = { ...reminderState(), ...patch };
    await register(account, publicKey, { time, kinds });
    return true;
  } catch (error) {
    console.error('[reviewflow3] update reminders failed', error);
    return false;
  }
}

async function unsubscribe() {
  const registration = await navigator.serviceWorker?.getRegistration();
  await (await registration?.pushManager?.getSubscription())?.unsubscribe();
}

/**
 * Turns reminders off here. Ending the subscription is what guarantees silence, even if the server cannot
 * be told now: it removes the device once the push service answers that it expired (not all do at once).
 */
export async function disableReminders(account: Account, repo?: StudyRepository) {
  const { deviceId } = reminderState();
  setState({ on: false, saved: undefined });
  await unsubscribe().catch(() => undefined);
  try {
    const last = await deleteDevice(account, deviceId);
    if (last && repo) await flagProfile(repo, false);
  } catch (error) { console.error('[reviewflow3] remove reminder device failed', error); }
}

/** Before this device changes account: the old one must stop reminding it. `keep` registers it on the next. */
export async function releaseReminders(account: Account, keep: boolean) {
  if (!reminderState().on) return;
  await disableReminders(account);
  if (keep) setState({ on: true });
}

/** On opening the app: renews the subscription if the browser, the account or the time zone changed. */
export async function refreshReminders(account: Account, repo: StudyRepository) {
  if (!reminderState().on || pushSupport() !== 'ok') return;
  // Permission taken back in the browser settings.
  if (Notification.permission !== 'granted') { await disableReminders(account, repo); return; }
  const publicKey = await pushPublicKey();
  if (!publicKey) return;
  await register(account, publicKey, reminderState());
  await flagProfile(repo, true);
}

export type TestResult = 'sent' | 'too-soon' | 'gone' | 'failed';

export async function sendTest(account: Account): Promise<TestResult> {
  try {
    let token = 'local';
    if (account.mode === 'cloud') {
      const [{ getApp }, { getAuth }] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
      token = await getAuth(getApp(FIREBASE_APP_NAME)).currentUser?.getIdToken() ?? '';
    }
    const response = await fetch('/api/push/test', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ deviceId: reminderState().deviceId }),
    });
    if (response.ok) return 'sent';
    if (response.status === 429) return 'too-soon';
    if (response.status === 404 || response.status === 410) { setState({ saved: undefined }); return 'gone'; }
    return 'failed';
  } catch { return 'failed'; }
}
