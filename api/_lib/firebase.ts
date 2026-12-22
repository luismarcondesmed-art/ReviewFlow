import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { type DocumentSnapshot, type Firestore, initializeFirestore, type Timestamp } from 'firebase-admin/firestore';
import { deviceDocId, type PushDevice, type ReminderDigest } from '../../src/domain/reminders.js';
import type { PushConfig } from './config.js';
import type { ReminderStore, StoredDevice } from './reminders.js';

const app = (config: PushConfig) => getApps()[0] ?? initializeApp({ credential: cert(config.serviceAccount), projectId: config.serviceAccount.projectId });

let db: Firestore | undefined;
// REST instead of gRPC: a faster start for a function that runs for a second twice an hour.
const firestore = (config: PushConfig) => { db ??= initializeFirestore(app(config), { preferRest: true }); return db; };

/** The account behind a Firebase ID token, or undefined when it is not valid. */
export async function uidFromToken(config: PushConfig, token: string): Promise<string | undefined> {
  try { return (await getAuth(app(config)).verifyIdToken(token)).uid; } catch { return undefined; }
}

const toRow = (doc: DocumentSnapshot): StoredDevice => ({ id: doc.id, device: doc.data() as PushDevice, version: doc.updateTime });
/** gRPC codes: the document changed (9) or is gone (5). */
const lostRace = (error: unknown) => [5, 9].includes(Number((error as { code?: unknown }).code));

export function firestoreStore(config: PushConfig): ReminderStore {
  const devices = firestore(config).collection('pushDevices');
  return {
    async due(now, limit) {
      return (await devices.where('nextAt', '<=', now).orderBy('nextAt').limit(limit).get()).docs.map(toRow);
    },
    async digest(uid) {
      return (await firestore(config).collection('reminderDigests').doc(uid).get()).data() as ReminderDigest | undefined;
    },
    async reschedule(row, nextAt) {
      try {
        return { version: (await devices.doc(row.id).update({ nextAt }, { lastUpdateTime: row.version as Timestamp })).writeTime };
      } catch (error) {
        if (lostRace(error)) return undefined;
        throw error;
      }
    },
    async remove(row) {
      try { await devices.doc(row.id).delete({ lastUpdateTime: row.version as Timestamp }); } catch (error) { if (!lostRace(error)) throw error; }
    },
  };
}

const TEST_INTERVAL_MS = 10_000;

/** The caller's own device, marked as tested now; `busy` when asked again too soon. */
export async function claimTest(config: PushConfig, uid: string, deviceId: string, now: number): Promise<StoredDevice | 'busy' | undefined> {
  const ref = firestore(config).collection('pushDevices').doc(deviceDocId(uid, deviceId));
  return firestore(config).runTransaction(async tx => {
    const doc = await tx.get(ref);
    if (!doc.exists) return undefined;
    if (now - Number(doc.get('testedAt') ?? 0) < TEST_INTERVAL_MS) return 'busy' as const;
    tx.update(ref, { testedAt: now });
    return toRow(doc);
  });
}

export const removeDevice = (config: PushConfig, id: string) => firestore(config).collection('pushDevices').doc(id).delete();
