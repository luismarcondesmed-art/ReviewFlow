import { PROFILE_ID } from '../../domain/entities';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function RevisarPage() {
  const topics = useCollection('topics');
  const cards = useCollection('cards');
  return (
    <section aria-labelledby="revisar-title">
      <h1 id="revisar-title">Revisar</h1>
      <p>{topics?.length ?? '…'} tema(s) · {cards?.length ?? '…'} cartão(ões)</p>
      <p className="rf-muted">Temas com FSRS-7 e flashcards chegam na etapa 7.</p>
    </section>
  );
}

export function ProgressoPage() {
  const sessions = useCollection('sessions');
  const exams = useCollection('exams');
  const minutes = sessions?.reduce((sum, s) => sum + s.minutes, 0);
  return (
    <section aria-labelledby="progresso-title">
      <h1 id="progresso-title">Progresso</h1>
      <p>{minutes ?? '…'} min estudados · {exams?.length ?? '…'} simulado(s)</p>
      <p className="rf-muted">Estatísticas, simulados e metas chegam na etapa 8.</p>
    </section>
  );
}

export function AjustesPage() {
  const { mode, uid } = useRepository();
  const profiles = useCollection('profile');
  const profile = profiles?.find(p => p.id === PROFILE_ID);
  return (
    <section aria-labelledby="ajustes-title">
      <h1 id="ajustes-title">Ajustes</h1>
      <dl className="rf-facts">
        <dt>Armazenamento</dt>
        <dd>{mode === 'cloud' ? 'Firebase (offline e sincronizado)' : 'Local, só nesta aba'}</dd>
        {uid && <><dt>Conta</dt><dd>Anônima · {uid.slice(0, 8)}…</dd></>}
        <dt>Tempo por dia</dt>
        <dd>{profile ? profile.weeklyMinutes.map((m, i) => `${WEEKDAYS[i]} ${m}`).join(' · ') : '…'} min</dd>
        <dt>Retenção desejada (FSRS-7)</dt>
        <dd>{profile ? `${Math.round(profile.fsrs.desiredRetention * 100)}%` : '…'}</dd>
      </dl>
    </section>
  );
}
