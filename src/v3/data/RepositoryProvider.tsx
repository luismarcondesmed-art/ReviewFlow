import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { createMemoryRepository, type StudyRepository } from '../../data/repository';
import { firebaseConfig, hasFirebaseConfig } from './firebaseConfig';

export type StorageMode = 'cloud' | 'local';
export interface RepositoryState { repo: StudyRepository; mode: StorageMode; uid?: string }

const RepositoryContext = createContext<RepositoryState | null>(null);

export function useRepository() {
  const state = use(RepositoryContext);
  if (!state) throw new Error('useRepository outside RepositoryProvider');
  return state;
}

async function connect(onWriteError: (error: unknown) => void): Promise<RepositoryState> {
  // Without Firebase variables (local dev, e2e tests) the app runs on an in-memory store.
  if (!hasFirebaseConfig()) return { repo: createMemoryRepository(), mode: 'local' };
  const { createFirestoreRepository } = await import('../../data/firestoreRepository');
  const { repo, uid } = await createFirestoreRepository(firebaseConfig(), { onWriteError });
  return { repo, mode: 'cloud', uid };
}

type Status = { kind: 'loading' } | { kind: 'ready'; state: RepositoryState } | { kind: 'error'; message: string };

const errorCode = (error: unknown) => (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.message : String(error));

export function RepositoryProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [writeError, setWriteError] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only exists to re-run the connection on retry.
  useEffect(() => {
    let active = true;
    connect(error => { if (active) setWriteError(errorCode(error)); })
      .then(state => { if (active) setStatus({ kind: 'ready', state }); })
      .catch((error: unknown) => {
        console.error('[reviewflow3] storage failed', error);
        if (active) setStatus({ kind: 'error', message: errorCode(error) });
      });
    return () => { active = false; };
  }, [attempt]);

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
      {children}
    </RepositoryContext>
  );
}
