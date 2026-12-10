import { Link } from 'react-router';
import { useCollection } from '../data/useCollection';
import { useProfile } from '../data/useProfile';
import { useRepository } from '../data/RepositoryProvider';
import { ACCENTS, FONTS, setAppearance, TEXT_SIZES, THEMES, useAppearance } from '../ui/appearance';
import { Card, EmptyState, formatMinutes, Help, Segmented } from '../ui/components';
import { Icon } from '../ui/Icon';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function RevisarPage() {
  const topics = useCollection('topics');
  const cards = useCollection('cards');
  return (
    <div className="rf-page">
      <header className="rf-page-head">
        <h1>Revisar</h1>
        <p className="rf-muted">{topics?.length ?? '…'} tema(s) · {cards?.length ?? '…'} cartão(ões)</p>
      </header>
      <EmptyState icon="review" title="Revisões chegam na etapa 7">
        Temas com revisão espaçada (FSRS-7) e flashcards, numa sessão de foco.
      </EmptyState>
    </div>
  );
}

export function ProgressoPage() {
  const sessions = useCollection('sessions');
  const exams = useCollection('exams');
  const minutes = sessions?.reduce((sum, s) => sum + s.minutes, 0);
  return (
    <div className="rf-page">
      <header className="rf-page-head">
        <h1>Progresso</h1>
      </header>
      <div className="rf-stat-row">
        <div className="rf-stat"><strong>{minutes === undefined ? '…' : formatMinutes(minutes)}</strong><span>estudados</span></div>
        <div className="rf-stat"><strong>{exams?.length ?? '…'}</strong><span>simulado(s)</span></div>
      </div>
      <EmptyState icon="chart" title="Gráficos chegam na etapa 8">
        Horas por semana, mapa de atividade, simulados e pontos fracos por matéria.
      </EmptyState>
    </div>
  );
}

export function AppearanceControls() {
  const a = useAppearance();
  return (
    <div className="rf-settings-group">
      <Segmented label="Tema" value={a.theme} options={THEMES} onChange={theme => setAppearance({ theme })} />
      <Segmented label="Fonte" value={a.font} options={FONTS} onChange={font => setAppearance({ font })} />
      <Segmented label="Cor de destaque" value={a.accent} options={ACCENTS} onChange={accent => setAppearance({ accent })} />
      <Segmented label="Tamanho do texto" value={a.textSize} options={TEXT_SIZES} onChange={textSize => setAppearance({ textSize })} />
    </div>
  );
}

export function AjustesPage() {
  const { mode, uid } = useRepository();
  const profile = useProfile()?.profile;
  const max = Math.max(60, ...(profile?.weeklyMinutes ?? []));
  return (
    <div className="rf-page">
      <header className="rf-page-head">
        <h1>Ajustes</h1>
      </header>

      <Card aria-labelledby="aparencia-title">
        <div className="rf-section">
          <div className="rf-section-head">
            <h2 id="aparencia-title">Aparência</h2>
            <Link to="/visual" className="rf-btn rf-btn-ghost" viewTransition><Icon name="palette" size={18} /> Comparar</Link>
          </div>
          <AppearanceControls />
        </div>
      </Card>

      <Card aria-labelledby="estudo-title">
        <div className="rf-section">
          <h2 id="estudo-title">Estudo</h2>
          <p className="rf-label">Tempo por dia</p>
          <div className="rf-week" role="img" aria-label={profile ? profile.weeklyMinutes.map((m, i) => `${WEEKDAYS[i]} ${m} min`).join(', ') : 'Carregando'}>
            {WEEKDAYS.map((d, i) => (
              <div key={d}>
                <span>{profile ? profile.weeklyMinutes[i] : ''}</span>
                <i style={{ blockSize: `${((profile?.weeklyMinutes[i] ?? 0) / max) * 4.5}rem` }} />
                <span>{d}</span>
              </div>
            ))}
          </div>
          <dl className="rf-facts">
            <dt>
              Retenção desejada{' '}
              <Help title="retenção desejada">
                <p>A chance de você lembrar de um tema no dia da revisão. 90% é o equilíbrio recomendado: mais alto significa revisões mais frequentes.</p>
              </Help>
            </dt>
            <dd className="rf-num">{profile ? `${Math.round(profile.fsrs.desiredRetention * 100)}%` : '…'}</dd>
          </dl>
        </div>
      </Card>

      <Card aria-labelledby="conta-title">
        <div className="rf-section">
          <h2 id="conta-title">Conta e dados</h2>
          <dl className="rf-facts">
            <dt>Armazenamento</dt>
            <dd>{mode === 'cloud' ? 'Firebase (offline e sincronizado)' : 'Local, só nesta aba'}</dd>
            {uid && <><dt>Conta</dt><dd className="rf-num">Anônima · {uid.slice(0, 8)}…</dd></>}
          </dl>
        </div>
      </Card>
    </div>
  );
}
