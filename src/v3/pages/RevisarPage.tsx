import { deckCounts } from '../../domain/flashcards';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Review, ReviewRating, Subject, Topic } from '../../domain/entities';
import { accuracy, daysLate, focusList, questionStats, RATING_LABELS, ratingFromQuestions, retrievability } from '../data/memory';
import { areaFor } from '../data/questions/bank';
import { useStudyActions } from '../data/study';
import { useCollection } from '../data/useCollection';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle, ProgressRing, Widget } from '../ui/apple';
import { Button, Help, Priority, Segmented, Sheet, SubjectChip, plural } from '../ui/components';
import { useOverlays } from '../overlays';
import { Icon } from '../ui/Icon';

const RATINGS = ([1, 2, 3, 4] as const).map(r => ({ id: String(r) as `${ReviewRating}`, label: RATING_LABELS[r] }));
export const shortDay = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
export const pct = (v: number | undefined) => (v === undefined ? '—' : `${Math.round(v * 100)}%`);

/** Shared state for the review sheet: the topic being reviewed, if any. */
export function useReviewSheet() {
  const [topic, setTopic] = useState<Topic | null>(null);
  return { topic, open: setTopic, close: () => setTopic(null) };
}

export function ReviewSheet({ topic, onClose }: { topic: Topic | null; onClose: () => void }) {
  // Keyed by topic: opening another topic starts with an empty form, not the previous one's numbers.
  return (
    <Sheet open={topic !== null} title="Revisar tema" onClose={onClose}>
      {topic && <ReviewForm key={topic.id} topic={topic} onClose={onClose} />}
    </Sheet>
  );
}

function ReviewForm({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const study = useStudyActions();
  const reviews = useCollection('reviews');
  const subjects = useCollection('subjects');
  const [correct, setCorrect] = useState('');
  const [total, setTotal] = useState('');
  const [manual, setManual] = useState<`${ReviewRating}` | null>(null);
  const [notes, setNotes] = useState('');
  const c = Number(correct);
  const t = Number(total);
  const invalid = total !== '' && (correct === '' || c > t);
  const auto = total !== '' && !invalid ? ratingFromQuestions(c, t) : undefined;
  const rating = manual ? (Number(manual) as ReviewRating) : auto;
  const history = (reviews ?? []).filter(r => r.targetId === topic.id).sort((a, b) => b.at - a.at);
  const lastNotes = history.find(r => r.notes)?.notes;
  const subject = subjects?.find(s => s.id === topic.subjectId);
  const { openTreino } = useOverlays();
  const area = areaFor(topic.title, subject?.name);

  function save(e: FormEvent) {
    e.preventDefault();
    if (!rating || invalid) return;
    void study.review(topic, { rating, correct: t ? c : undefined, total: t || undefined, notes });
    onClose();
  }

  return (
        <form className="rf-section" onSubmit={save}>
          <div className="rf-detail-head">
            <SubjectChip id={topic.subjectId} name={subject?.name ?? topic.subjectId} colour={subject?.color} />
            <p className="rf-detail-title">{topic.title}</p>
            <span className="rf-muted rf-small">{history.length - 1 > 0 ? `${plural(history.length - 1, 'revisão', 'revisões')} antes` : 'Primeira revisão'}</span>
          </div>
          {lastNotes && <p className="rf-detail-notes"><strong>Da última vez:</strong> {lastNotes}</p>}
          {area && (
            <button type="button" className="rf-treino-cta" onClick={() => { openTreino({ title: topic.title, area, topicId: topic.id, subjectId: topic.subjectId }); onClose(); }}>
              <Icon name="target" size={18} />
              <span><strong>Sem questões à mão?</strong> Treine 5 do banco do app e o resultado vem preenchido.</span>
            </button>
          )}
          <div className="rf-field-row">
            <div className="rf-field"><label htmlFor="rv-correct">Acertos</label><input id="rv-correct" className="rf-input" inputMode="numeric" value={correct} onChange={e => setCorrect(e.target.value.replace(/\D/g, ''))} /></div>
            <div className="rf-field"><label htmlFor="rv-total">Questões</label><input id="rv-total" className="rf-input" inputMode="numeric" value={total} onChange={e => setTotal(e.target.value.replace(/\D/g, ''))} /></div>
          </div>
          {invalid && <p role="alert" className="rf-alert rf-alert-error">Acertos não podem passar do total de questões.</p>}
          <div className="rf-field">
            <Segmented label="Como foi" value={manual ?? (auto ? (String(auto) as `${ReviewRating}`) : ('' as `${ReviewRating}`))} options={RATINGS} onChange={setManual} />
            <p className="rf-muted rf-small">
              {auto && !manual ? `Calculado pelo acerto de ${Math.round((c / t) * 100)}%. Toque em outra opção se a sensação foi diferente.`
                : t > 0 && t < 5 ? 'Com menos de 5 questões, escolha você como foi.'
                : !t ? 'Sem questões? Escolha como foi a revisão (leitura, resumo, flashcards).' : ''}
            </p>
          </div>
          <div className="rf-field"><label htmlFor="rv-notes">O que errei</label><textarea id="rv-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Pegadinhas, conceitos confundidos… aparece na próxima revisão." /></div>
          <Button type="submit" variant="primary" icon="check" disabled={!rating || invalid}>Salvar revisão</Button>
        </form>
  );
}

function NewTopicSheet({ open, onClose, subjects }: { open: boolean; onClose: () => void; subjects: Subject[] }) {
  const study = useStudyActions();
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const valid = title.trim() && subjectId;
  return (
    <Sheet open={open} title="Novo tema" onClose={onClose}>
      <form className="rf-section" onSubmit={e => { e.preventDefault(); if (!valid) return; void study.addTopic(title.trim(), subjectId); setTitle(''); onClose(); }}>
        <p className="rf-muted">Para algo que você estudou fora dos cronogramas. A primeira revisão é agendada a partir de hoje.</p>
        <div className="rf-field"><label htmlFor="nt-title">Tema</label><input id="nt-title" className="rf-input" value={title} onChange={e => setTitle(e.target.value)} /></div>
        <div className="rf-field">
          <label htmlFor="nt-subject">Matéria</label>
          <select id="nt-subject" className="rf-input" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
            <option value="">Escolha…</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <Button type="submit" variant="primary" icon="plus" disabled={!valid}>Criar tema</Button>
      </form>
    </Sheet>
  );
}

export function TopicRow({ topic, subject, today, score, onReview, reasons }: {
  topic: Topic; subject?: Subject; today: string; score?: { correct: number; total: number }; onReview: () => void; reasons?: string[];
}) {
  const late = daysLate(topic.memory, today);
  const acc = score ? accuracy(score) : undefined;
  const when = !topic.memory ? '' : late > 0 ? `atrasada ${late} dia${late > 1 ? 's' : ''}` : topic.memory.dueAt === today ? 'hoje' : shortDay(topic.memory.dueAt);
  return (
    <div className="rf-cell">
      <ProgressRing value={acc ?? retrievability(topic.memory, today) ?? 0} size={38} label={acc !== undefined ? 'Acerto' : 'Lembrança'} />
      <button type="button" className="rf-cell-main" onClick={onReview}>
        <span className="rf-cell-title">{topic.title}</span>
        <span className="rf-cell-meta">
          <SubjectChip id={topic.subjectId} name={subject?.name ?? topic.subjectId} colour={subject?.color} />
          <Priority value={topic.priority} />
          {reasons ? <span className="rf-cell-date">{reasons.join(' · ')}</span> : when && <span className="rf-cell-date" data-late={late > 0}>{when}</span>}
        </span>
      </button>
      <Button variant="ghost" onClick={onReview} aria-label={`Revisar ${topic.title}`}>Revisar</Button>
    </div>
  );
}

export function RevisarPage() {
  const today = useToday();
  const topics = useCollection('topics');
  const reviews = useCollection('reviews');
  const subjects = useCollection('subjects');
  const lessons = useCollection('lessons');
  const flash = deckCounts(useCollection('cards') ?? [], today);
  const study = useStudyActions();
  const sheet = useReviewSheet();
  const [adding, setAdding] = useState(false);

  const subjectById = new Map(subjects?.map(s => [s.id, s]));
  const all = topics ?? [];
  const due = all.filter(t => t.memory && t.memory.dueAt <= today)
    .sort((a, b) => daysLate(b.memory, today) - daysLate(a.memory, today) || (retrievability(a.memory, today) ?? 1) - (retrievability(b.memory, today) ?? 1));
  const soon = all.filter(t => t.memory && t.memory.dueAt > today && t.memory.dueAt <= addDays(today, 7))
    .sort((a, b) => (a.memory?.dueAt ?? '').localeCompare(b.memory?.dueAt ?? ''));
  const stats = questionStats(all, reviews ?? []);
  const month = questionStats(all, reviews ?? [], addDays(today, -30)).all;
  const focus = focusList(all, reviews ?? [], today);
  const topicIds = new Set(all.map(t => t.id));
  const missing = (lessons ?? []).filter(l => l.status === 'done' && !topicIds.has(`t~${l.id}`));
  const doneToday = (reviews ?? []).filter((r: Review) => r.date === today && r.questions).length;

  return (
    <div className="rf-page">
      <LargeTitle
        title="Revisões" eyebrow="Revisão por questões · FSRS-7"
        trailing={<button type="button" className="rf-glass-circle rf-accent-circle" aria-label="Novo tema" onClick={() => setAdding(true)}><Icon name="plus" /></button>}
      />

      {missing.length > 0 && (
        <div className="rf-banner-soft">
          <span><strong>{missing.length}</strong> {missing.length === 1 ? 'aula concluída' : 'aulas concluídas'} ainda fora do banco de estudo.</span>
          <Button variant="primary" icon="plus" onClick={() => void study.addFromLessons(missing)}>Adicionar</Button>
        </div>
      )}

      <div className="rf-widgets">
        <Widget title="Para hoje" icon="review" tint="var(--ring-3)">
          <p className="rf-widget-number rf-num">{due.length}</p>
          <p className="rf-widget-caption">{doneToday ? `${doneToday === 1 ? '1 feita' : `${doneToday} feitas`} hoje` : due.length ? 'temas para revisar' : 'nada pendente'}</p>
        </Widget>
        <Widget title="Acerto (30 dias)" icon="target" tint="var(--ring-2)">
          <p className="rf-widget-number rf-num">{pct(accuracy(month))}</p>
          <p className="rf-widget-caption rf-num">{month.correct}/{month.total} questões</p>
        </Widget>
        <Widget title="Questões" icon="check" tint="var(--ring-1)">
          <p className="rf-widget-number rf-num">{stats.all.total}</p>
          <p className="rf-widget-caption rf-num">{stats.all.total - stats.all.correct} erros no total</p>
        </Widget>
        <Widget title="Banco" icon="book" tint="var(--subject-4)">
          <p className="rf-widget-number rf-num">{all.length}</p>
          <p className="rf-widget-caption">temas estudados</p>
        </Widget>
      </div>

      <Link to={flash.today > 0 ? '/flashcards/estudar' : '/flashcards'} className="rf-flash-strip" viewTransition data-due={flash.today > 0 || undefined}>
        <Icon name="cards" size={20} />
        <span><strong>Flashcards</strong> {flash.total === 0 ? 'Crie um baralho para revisar fatos rápidos.' : flash.today > 0 ? `${flash.today} para hoje` : 'tudo em dia'}</span>
        <Icon name="chevronRight" size={16} />
      </Link>

      <InsetGroup id="hoje-rev-title" title="Para hoje" trailing={due.length ? <span className="rf-count">{due.length}</span> : undefined}
        footer={due.length ? 'Resolva um bloco de questões do tema (10 a 20 é um bom número) e registre o acerto.' : undefined}>
        {topics === undefined ? <li className="rf-cell rf-cell-empty">Carregando…</li>
          : due.length === 0 ? <li className="rf-cell rf-cell-empty">{all.length ? 'Nenhuma revisão para hoje.' : 'Conclua aulas para que elas entrem aqui com revisões agendadas.'}</li>
          : due.map(t => <li key={t.id}><TopicRow topic={t} subject={subjectById.get(t.subjectId)} today={today} score={stats.byTopic.get(t.id)} onReview={() => sheet.open(t)} /></li>)}
      </InsetGroup>

      {focus.length > 0 && (
        <InsetGroup
          id="focar-title" title="Onde focar"
          trailing={<Help title="onde focar"><p>Temas em que uma revisão rende mais agora: erram mais nas questões, têm maior risco de esquecimento pelo FSRS-7, estão atrasados ou são de alta importância.</p></Help>}
        >
          {focus.map(f => <li key={f.topic.id}><TopicRow topic={f.topic} subject={subjectById.get(f.topic.subjectId)} today={today} score={stats.byTopic.get(f.topic.id)} reasons={f.reasons} onReview={() => sheet.open(f.topic)} /></li>)}
        </InsetGroup>
      )}

      {soon.length > 0 && (
        <InsetGroup id="semana-rev-title" title="Próximos 7 dias">
          {soon.slice(0, 8).map(t => <li key={t.id}><TopicRow topic={t} subject={subjectById.get(t.subjectId)} today={today} score={stats.byTopic.get(t.id)} onReview={() => sheet.open(t)} /></li>)}
        </InsetGroup>
      )}

      <InsetGroup id="banco-link-title">
        <li>
          <Link to="/revisar/banco" className="rf-cell rf-cell-button" viewTransition>
            <span className="rf-app-icon" style={{ background: 'var(--subject-4)' }}><Icon name="book" size={18} /></span>
            <span className="rf-cell-stack"><span className="rf-cell-title">Banco de estudo</span><small>Tudo o que você estudou, com acertos e erros por tema e matéria</small></span>
            <Icon name="chevronRight" size={16} />
          </Link>
        </li>
        <li>
          <Link to="/caderno" className="rf-cell rf-cell-button" viewTransition>
            <span className="rf-app-icon" style={{ background: 'var(--subject-1)' }}><Icon name="list" size={18} /></span>
            <span className="rf-cell-stack"><span className="rf-cell-title">Caderno de erros</span><small>Suas anotações e por que você erra</small></span>
            <Icon name="chevronRight" size={16} />
          </Link>
        </li>
      </InsetGroup>

      <ReviewSheet key={sheet.topic?.id ?? 'none'} topic={sheet.topic} onClose={sheet.close} />
      <NewTopicSheet open={adding} onClose={() => setAdding(false)} subjects={subjects ?? []} />
    </div>
  );
}
