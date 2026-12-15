import { createContext, type ReactNode, use, useEffect, useRef, useState } from 'react';
import type { StudyRepository } from '../../data/repository';
import { bootUid, createMemoryBackend, createSyncedRepository, localStorageBoot, setBootUid, type SyncedRepository } from '../../data/syncedRepository';
import { firebaseConfig, hasFirebaseConfig } from './firebaseConfig';

export type StorageMode = 'cloud' | 'local';
export interface RepositoryState { repo: StudyRepository; mode: StorageMode; uid?: string }

const RepositoryContext = createContext<RepositoryState | null>(null);

export function useRepository() {
  const state = use(RepositoryContext);
  if (!state) throw new Error('useRepository outside RepositoryProvider');
  return state;
}

type Status =
  | { kind: 'loading' }
  | { kind: 'ready'; state: RepositoryState; repo: SyncedRepository; attached: boolean }
  | { kind: 'error'; message: string };

const errorCode = (error: unknown) => (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.message : String(error));

/**
 * Opens the data. In cloud mode a device that has been here before opens at once from its localStorage
 * snapshot, and Firestore is connected in the background; the first visit waits for the connection.
 * Without Firebase variables (local dev, e2e tests) the same repository runs without a server.
 */
function initialStatus(onWriteError: (error: unknown) => void): Status {
  if (!hasFirebaseConfig()) {
    const repo = createSyncedRepository();
    repo.attach(createMemoryBackend());
    return { kind: 'ready', state: { repo, mode: 'local' }, repo, attached: true };
  }
  const uid = bootUid();
  if (!uid) return { kind: 'loading' };
  const repo = createSyncedRepository({ boot: localStorageBoot(uid), onWriteError });
  return { kind: 'ready', state: { repo, mode: 'cloud', uid }, repo, attached: false };
}

export function RepositoryProvider({ children }: { children: ReactNode }) {
  const reportRef = useRef<(error: unknown) => void>(() => undefined);
  const onWriteError = (error: unknown) => reportRef.current(error);
  const [status, setStatus] = useState<Status>(() => initialStatus(onWriteError));
  const [attempt, setAttempt] = useState(0);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [offline, setOffline] = useState<string | null>(null);
  reportRef.current = error => setWriteError(errorCode(error));
  const needsBackend = status.kind === 'loading' || (status.kind === 'ready' && !status.attached);
  const waiting = status.kind === 'ready' && !status.attached ? status : undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only re-runs the connection on retry; the snapshot repo is fixed for the page.
  useEffect(() => {
    if (!needsBackend) return;
    let active = true;
    import('../../data/firestoreRepository')
      .then(m => m.connectFirestore(firebaseConfig()))
      .then(({ uid, backend }) => {
        if (!active) return;
        if (waiting) {
          // Another account than the snapshot's (the browser lost the login): start over on this one.
          if (waiting.state.uid !== uid) { setBootUid(uid); location.reload(); return; }
          waiting.repo.attach(backend);
          setOffline(null);
          setStatus({ ...waiting, attached: true });
          return;
        }
        setBootUid(uid);
        const repo = createSyncedRepository({ boot: localStorageBoot(uid), onWriteError });
        repo.attach(backend);
        setStatus({ kind: 'ready', state: { repo, mode: 'cloud', uid }, repo, attached: true });
      })
      .catch((error: unknown) => {
        console.error('[reviewflow3] storage failed', error);
        if (!active) return;
        if (waiting) setOffline(errorCode(error));
        else setStatus({ kind: 'error', message: errorCode(error) });
      });
    return () => { active = false; };
  }, [needsBackend, attempt]);

  if (status.kind === 'loading') return <p className="rf-center" role="status">Carregando…</p>;
  // Never open an empty app when storage fails: the user would think their data is gone.
  if (status.kind === 'error') {
    return (
      <div className="rf-center" role="alert">
        <h1>Não foi possível abrir seus dados</h1>
        <p>Verifique a conexão. Na primeira visita é preciso internet para criar sua conta.</p>
        <p className="rf-muted">{status.message}</p>
        <button type="button" onClick={() => { setStatus({ kind: 'loading' }); setAttempt(a => a + 1); }}>Tentar de novo</button>
      </div>
    );
  }
  return (
    <RepositoryContext value={status.state}>
      {writeError && (
        <div className="rf-banner" role="alert">
          <span>Uma alteração não foi salva no servidor e foi desfeita ({writeError}).</span>
          <button type="button" onClick={() => setWriteError(null)}>Ok</button>
        </div>
      )}
      {offline && (
        <div className="rf-banner" role="status">
          <span>Sem conexão com seus dados na nuvem. O que você fizer fica guardado neste aparelho e é enviado depois.</span>
          <button type="button" onClick={() => { setOffline(null); setAttempt(a => a + 1); }}>Tentar de novo</button>
        </div>
      )}
      {children}
    </RepositoryContext>
  );
}
