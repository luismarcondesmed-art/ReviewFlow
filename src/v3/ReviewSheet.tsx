import { type FormEvent, useState } from 'react';
import type { ReviewRating, Subject, Topic } from '../domain/entities';
import { accuracy, daysLate, RATING_LABELS, ratingFromQuestions, retrievability } from './data/memory';
import { areaFor } from './data/questions/bank';
import { useStudyActions } from './data/study';
import { useCollection } from './data/useCollection';
import { useOverlays } from './overlays';
import { ProgressRing } from './ui/apple';
import { Button, Priority, Segmented, Sheet, SubjectChip, plural } from './ui/components';
import { Icon } from './ui/Icon';

// Shared by Hoje, Revisar, Banco and Caderno; kept out of RevisarPage so opening Hoje does not load that page.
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
