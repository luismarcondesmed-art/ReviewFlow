// Firestore implementation of StudyRepository. Data lives under users/{uid}/{collection}/{id}.
// The persistent local cache makes the app work offline (reads come from the device, writes are
// queued and sent when back online) and keeps open tabs in step; anonymous auth gives every device an
// account from the first visit, which can later be upgraded to a Google login without losing data.
// Loaded on demand: the Firebase SDK is not part of the initial bundle.

import type { FirebaseOptions } from 'firebase/app';
import type { CollectionName, EntityTypes } from '../domain/entities';
import { stamp, type StudyRepository } from './repository';

export const FIREBASE_APP_NAME = 'reviewflow3';
const BATCH_LIMIT = 400; // Firestore allows 500 writes per batch.

export class RepositoryUnavailableError extends Error {}

export interface FirestoreRepositoryOptions {
  clock?: () => number;
  /**
   * Called when the server rejects a write (rules, quota). The local cache rolls the change back, so
   * the UI must tell the user; callers that ignore `synced` would otherwise never notice.
   */
  onWriteError?: (error: unknown) => void;
}

export async function createFirestoreRepository(config: FirebaseOptions, options: FirestoreRepositoryOptions = {}) {
  const clock = options.clock ?? Date.now;
  const reportFailure = (synced: Promise<void>) => {
    // Attaching a handler also keeps an ignored rejection from surfacing as "unhandled".
    synced.catch(error => {
      console.error('[reviewflow3] write rejected', error);
      options.onWriteError?.(error);
    });
    return synced;
  };
  if (!config.apiKey || !config.projectId) throw new RepositoryUnavailableError('Firebase não configurado.');
  const [{ initializeApp, getApps }, { getAuth, signInAnonymously }, fs] = await Promise.all([
    import('firebase/app'), import('firebase/auth'), import('firebase/firestore'),
  ]);
  const app = getApps().find(a => a.name === FIREBASE_APP_NAME) ?? initializeApp(config, FIREBASE_APP_NAME);
  const auth = getAuth(app);
  await auth.authStateReady();
  // First visit needs a connection to create the anonymous account; afterwards it is cached.
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  const uid = user.uid;

  let db: import('firebase/firestore').Firestore;
  try {
    db = fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true,
    });
  } catch {
    db = fs.getFirestore(app); // Already initialised (hot reload).
  }

  const col = (name: CollectionName) => fs.collection(db, 'users', uid, name);
  const queryFor = <K extends CollectionName>(name: K, filter?: { field: string; equals: unknown }) =>
    filter ? fs.query(col(name), fs.where(filter.field, '==', filter.equals)) : col(name);

  async function commitInBatches(apply: (batch: import('firebase/firestore').WriteBatch, index: number) => void, count: number) {
    const commits: Promise<void>[] = [];
    for (let start = 0; start < count; start += BATCH_LIMIT) {
      const batch = fs.writeBatch(db);
      for (let i = start; i < Math.min(count, start + BATCH_LIMIT); i++) apply(batch, i);
      commits.push(batch.commit());
    }
    await Promise.all(commits);
  }

  const repo: StudyRepository = {
    async get(collection, id) {
      const ref = fs.doc(col(collection), id);
      try {
        const snap = await fs.getDoc(ref);
        return snap.exists() ? snap.data() as EntityTypes[typeof collection] : undefined;
      } catch (error) {
        // Offline and not cached on the server path: fall back to whatever the device has.
        if ((error as { code?: string }).code !== 'unavailable') throw error;
        const cached = await fs.getDocFromCache(ref).catch(() => undefined);
        return cached?.exists() ? cached.data() as EntityTypes[typeof collection] : undefined;
      }
    },
    async list(collection, filter) {
      const snap = await fs.getDocs(queryFor(collection, filter));
      return snap.docs.map(d => d.data()) as never;
    },
    watch(collection, onChange, filter) {
      return fs.onSnapshot(queryFor(collection, filter),
        snap => onChange(snap.docs.map(d => d.data()) as never),
        error => console.error(`[reviewflow3] watch ${collection} failed`, error));
    },
    put(collection, rows) {
      const stamped = stamp(rows, clock());
      const synced = reportFailure(commitInBatches((batch, i) => batch.set(fs.doc(col(collection), stamped[i].id), stamped[i]), stamped.length));
      return { rows: stamped as never, synced };
    },
    remove(collection, ids) {
      return { synced: reportFailure(commitInBatches((batch, i) => batch.delete(fs.doc(col(collection), ids[i])), ids.length)) };
    },
  };
  return { repo, uid };
}
