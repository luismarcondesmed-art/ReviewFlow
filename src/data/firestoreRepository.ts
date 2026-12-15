// Firestore backend of the synced repository. Data lives under users/{uid}/{collection}/{id}.
// Built to spend few reads (the Spark plan allows 50k a day):
// - every write carries `serverAt` (server time), and each collection is followed with a query for
//   `serverAt > last seen`, so opening the app reads only what changed since the last visit, instead of
//   every document whenever a listener had been off for more than 30 minutes;
// - the first visit on a device (or after its cache was cleared) reads the collection once, then
//   switches to the "changed since" query;
// - deletions are tombstones (see syncedRepository.ts), so other devices learn about them;
// - the persistent cache keeps the app working offline (writes are queued and sent later).
// Loaded on demand: the Firebase SDK is not part of the initial bundle.

import type { FirebaseOptions } from 'firebase/app';
import type { Timestamp } from 'firebase/firestore';
import type { CollectionName } from '../domain/entities';
import { createSyncedRepository, type StoredRow, type SyncBackend, type SyncSink, type SyncedRepository, type BootStore } from './syncedRepository';

export const FIREBASE_APP_NAME = 'reviewflow3';
const BATCH_LIMIT = 400; // Firestore allows 500 writes per batch.
/** After this long in the background, listeners restart from the latest mark (a resume older than 30 min re-reads). */
const RESTART_AFTER_MS = 20 * 60_000;

export class RepositoryUnavailableError extends Error {}

export interface FirestoreRepositoryOptions {
  clock?: () => number;
  /** Snapshot of the tables between visits (localStorage in the app). */
  boot?: BootStore;
  /**
   * Called when the server rejects a write (rules, quota). The row goes back to the server's version,
   * so the UI must tell the user.
   */
  onWriteError?: (error: unknown) => void;
}

type Mark = { s: number; n: number };
const after = (a: Mark, b: Mark) => a.s > b.s || (a.s === b.s && a.n > b.n);

/** Signs in (anonymous on the first visit) and returns the backend for this account. */
export async function connectFirestore(config: FirebaseOptions): Promise<{ uid: string; backend: SyncBackend }> {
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
      // Unlimited, so documents outside a live query are never evicted: the "changed since" queries rely
      // on the cache holding everything seen before.
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager(), cacheSizeBytes: fs.CACHE_SIZE_UNLIMITED }),
      ignoreUndefinedProperties: true,
    });
  } catch {
    db = fs.getFirestore(app); // Already initialised (hot reload).
  }

  const col = (name: CollectionName) => fs.collection(db, 'users', uid, name);
  const markKey = `rf3-sync:${uid}`;
  const marks: Partial<Record<CollectionName, Mark>> = (() => {
    try { return JSON.parse(localStorage.getItem(markKey) ?? '{}'); } catch { return {}; }
  })();
  const saveMark = (name: CollectionName, mark: Mark) => {
    marks[name] = mark;
    try { localStorage.setItem(markKey, JSON.stringify(marks)); } catch { /* next visit reads more, nothing breaks */ }
  };

  const toRow = (doc: import('firebase/firestore').DocumentSnapshot): StoredRow => {
    const { serverAt: _server, ...row } = doc.data() as StoredRow & { serverAt?: unknown };
    return row;
  };
  const markOf = (doc: import('firebase/firestore').DocumentSnapshot): Mark | undefined => {
    if (doc.metadata.hasPendingWrites) return undefined;
    const t = doc.get('serverAt') as Timestamp | null | undefined;
    return t instanceof fs.Timestamp ? { s: t.seconds, n: t.nanoseconds } : undefined;
  };

  const sinks = new Map<CollectionName, SyncSink>();
  const restarts: (() => void)[] = [];

  function follow(name: CollectionName, sink: SyncSink) {
    sinks.set(name, sink);
    let stop = () => {};

    const listen = (mark: Mark | undefined) => {
      stop();
      const q = mark ? fs.query(col(name), fs.where('serverAt', '>', new fs.Timestamp(mark.s, mark.n))) : col(name);
      let latest = mark;
      // Metadata changes too: when the cache already matches the server (an empty collection, say), the
      // server's confirmation changes no document and would otherwise never be reported.
      const unsubscribe = fs.onSnapshot(q, { includeMetadataChanges: true }, snap => {
        const rows: StoredRow[] = [];
        for (const change of snap.docChanges()) {
          // A document leaving the query was hard-deleted (by an older version of the app).
          if (change.type === 'removed') rows.push({ id: change.doc.id, createdAt: 0, updatedAt: 0, deleted: true });
          else rows.push(toRow(change.doc));
        }
        sink.apply(rows, !snap.metadata.fromCache);
        if (snap.metadata.fromCache) return;
        for (const doc of mark ? snap.docChanges().map(c => c.doc) : snap.docs) {
          const m = markOf(doc);
          if (m && (!latest || after(m, latest))) latest = m;
        }
        if (!mark) {
          // Full read done: from now on ask only for changes. Old documents without serverAt are
          // already in the cache; they get one on their next change.
          const start = latest ?? { s: 0, n: 1 };
          saveMark(name, start);
          listen(start);
        } else if (latest && after(latest, marks[name] ?? mark)) saveMark(name, latest);
      }, error => console.error(`[reviewflow3] follow ${name} failed`, error));
      stop = unsubscribe;
    };

    restarts.push(() => { const mark = marks[name]; if (mark) listen(mark); });

    fs.getDocsFromCache(col(name))
      .then(snap => {
        sink.apply(snap.docs.map(toRow), false);
        // Without a mark, or with an empty cache (cleared by the browser), read the whole collection.
        listen(snap.empty ? undefined : marks[name]);
      })
      .catch(() => listen(undefined));
  }

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > RESTART_AFTER_MS) for (const restart of restarts) restart();
  });

  async function write(name: CollectionName, rows: StoredRow[]) {
    const commits: Promise<void>[] = [];
    for (let start = 0; start < rows.length; start += BATCH_LIMIT) {
      const batch = fs.writeBatch(db);
      for (const row of rows.slice(start, start + BATCH_LIMIT)) batch.set(fs.doc(col(name), row.id), { ...row, serverAt: fs.serverTimestamp() });
      commits.push(batch.commit());
    }
    try {
      await Promise.all(commits);
    } catch (error) {
      // The cache rolled the rejected write back: show the server's version again.
      const docs = await Promise.all(rows.map(row => fs.getDocFromCache(fs.doc(col(name), row.id)).catch(() => undefined)));
      const back = docs.map((doc, i): StoredRow => doc?.exists() ? toRow(doc) : { id: rows[i].id, createdAt: 0, updatedAt: 0, deleted: true });
      // After the repository has released these ids (it ignores incoming rows while a write is pending).
      setTimeout(() => sinks.get(name)?.apply(back, false), 0);
      throw error;
    }
  }

  return { uid, backend: { follow, write } };
}

/** A synced repository connected to Firestore (used for an account switch, where no snapshot exists). */
export async function createFirestoreRepository(config: FirebaseOptions, options: FirestoreRepositoryOptions = {}): Promise<{ repo: SyncedRepository; uid: string }> {
  const { uid, backend } = await connectFirestore(config);
  const repo = createSyncedRepository(options);
  repo.attach(backend);
  return { repo, uid };
}
