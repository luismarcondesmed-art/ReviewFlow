import { type FormEvent, useState } from 'react';
import type { ErrorCounts, ErrorReason, ReviewRating } from '../domain/entities';
import { RATING_LABELS, ratingFromQuestions } from './data/memory';
import { ERROR_REASONS } from './data/plan';
import { useStudyActions } from './data/study';
import { useCollection } from './data/useCollection';
import { useLessonActions } from './data/useLessonActions';
import { Button, Segmented, Sheet, Switch } from './ui/components';
import { useToast } from './ui/toast';

// "Registrar estudo": one form for every kind of study. Questions on a topic become an FSRS-7 review
// (the score sets the grade); time always becomes a session, so hours and questions add up in one place.

export type LogKind = 'questions' | 'theory' | 'review';
export interface LogPrefill { kind?: LogKind; topicId?: string; subjectId?: string; lessonId?: string; minutes?: number; correct?: number; total?: number }

const KINDS = [
  { id: 'questions', label: 'Questões' },
  { id: 'theory', label: 'Teoria' },
  { id: 'review', label: 'Revisão' },
] as const;
const RATINGS = ([1, 2, 3, 4] as const).map(r => ({ id: String(r) as `${ReviewRating}`, label: RATING_LABELS[r] }));
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);
const dayLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'numeric' });

function LogForm({ prefill, onClose }: { prefill: LogPrefill; onClose: () => void }) {
  const topics = useCollection('topics') ?? [];
  const subjects = useCollection('subjects') ?? [];
  const reviews = useCollection('reviews') ?? [];
  const study = useStudyActions();
  const lessonActions = useLessonActions();
  const toast = useToast();
  const lesson = useCollection('lessons')?.find(l => l.id === prefill.lessonId);
  const [completeLesson, setCompleteLesson] = useState(true);
  const initial = topics.find(t => t.id === prefill.topicId);
  const [kind, setKind] = useState<LogKind>(prefill.kind ?? 'questions');
  const [topicText, setTopicText] = useState(initial?.title ?? '');
  const [subjectId, setSubjectId] = useState(prefill.subjectId ?? initial?.subjectId ?? '');
  const [minutes, setMinutes] = useState(prefill.minutes ? String(prefill.minutes) : '');
  const [correct, setCorrect] = useState(prefill.correct !== undefined ? String(prefill.correct) : '');
  const [total, setTotal] = useState(prefill.total !== undefined ? String(prefill.total) : '');
  const [manual, setManual] = useState<`${ReviewRating}` | null>(null);
  const [errors, setErrors] = useState<ErrorCounts>({});
  const [notes, setNotes] = useState('');

  const topic = topics.find(t => t.title.toLowerCase() === topicText.trim().toLowerCase());
  const isNewTopic = topicText.trim() !== '' && !topic;
  const subjectName = new Map(subjects.map(s => [s.id, s.name]));
  const c = Number(correct);
  const t = Number(total);
  const withQuestions = kind !== 'theory';
  const invalid = withQuestions && total !== '' && (correct === '' || c > t);
  const auto = withQuestions && t > 0 && !invalid ? ratingFromQuestions(c, t) : undefined;
  const rating = manual ? (Number(manual) as ReviewRating) : auto;
  const wrong = withQuestions && t > 0 && !invalid ? t - c : 0;
  const reasonsUsed = Object.values(errors).reduce((a, b) => a + (b ?? 0), 0);
  const lastNotes = topic ? [...reviews].filter(r => r.targetId === topic.id && r.notes).sort((a, b) => b.at - a.at)[0]?.notes : undefined;
  const makesReview = Boolean(topic) && kind !== 'theory' && (t > 0 || kind === 'review');
  const newWithQuestions = isNewTopic && withQuestions && t > 0;
  const needsRating = (makesReview || newWithQuestions) && !rating;
  const canSave = !invalid && !needsRating && (Number(minutes) > 0 || t > 0 || makesReview) && (topic || subjectId || isNewTopic || lesson) && !(isNewTopic && !subjectId);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    let topicId = topic?.id;
    const questions = withQuestions && t > 0 ? { correct: c, total: t } : undefined;
    let reviewId: string | undefined;
    let nextDue: string | undefined;
    if (!topicId && isNewTopic) {
      // Questions logged with a new topic become its first study, so the score counts and schedules it.
      const first = questions && rating ? { rating, questions, notes, errors } : undefined;
      topicId = await study.addTopic(topicText.trim(), subjectId, true, first);
      if (first) reviewId = `${topicId}~0`;
    }
    if (topic && makesReview && rating) {
      ({ reviewId, nextDue } = await study.review(topic, { rating, correct: questions?.correct, total: questions?.total, notes, errors, quiet: true }));
    }
    study.logSession({
      kind, minutes: Number(minutes) || 0, topicId, lessonId: prefill.lessonId, subjectId: topic?.subjectId ?? (subjectId || lesson?.subjectId || undefined),
      questions, errors: reviewId ? undefined : errors, notes: reviewId ? undefined : notes, reviewId,
    });
    if (lesson && lesson.status !== 'done' && completeLesson) lessonActions.complete(lesson);
    else toast({ message: nextDue ? `Estudo registrado. Próxima revisão: ${dayLabel(nextDue)}.` : 'Estudo registrado.' });
    onClose();
  }

  return (
    <form className="rf-section rf-log" onSubmit={save}>
      <Segmented label="Tipo" value={kind} options={KINDS} onChange={setKind} />

      {lesson && (
        <div className="rf-log-lesson">
          <span className="rf-muted rf-small">Aula</span>
          <strong>{lesson.title}</strong>
          {lesson.status !== 'done' && <Switch label="Marcar a aula como concluída" checked={completeLesson} onChange={setCompleteLesson} />}
        </div>
      )}

      {!lesson && (<>
      <div className="rf-field">
        <label htmlFor="log-topic">Tema</label>
        <input id="log-topic" className="rf-input" list="log-topics" value={topicText} autoComplete="off"
          onChange={e => setTopicText(e.target.value)} placeholder="Comece a digitar ou crie um novo" />
        <datalist id="log-topics">
          {topics.map(tp => <option key={tp.id} value={tp.title}>{subjectName.get(tp.subjectId) ?? ''}</option>)}
        </datalist>
        {topic && <small className="rf-muted">{subjectName.get(topic.subjectId) ?? topic.subjectId}</small>}
      </div>
      {!topic && (
        <div className="rf-field">
          <label htmlFor="log-subject">Matéria{isNewTopic ? ' do novo tema' : ''}</label>
          <select id="log-subject" className="rf-input" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
            <option value="">Escolha…</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {isNewTopic && <small className="rf-muted">“{topicText.trim()}” entra no banco de estudo com revisões pelo FSRS-7.</small>}
        </div>
      )}
      </>)}

      {lastNotes && <p className="rf-detail-notes"><strong>Da última vez:</strong> {lastNotes}</p>}

      <div className="rf-field-row rf-field-row-3">
        <div className="rf-field"><label htmlFor="log-minutes">Minutos</label><input id="log-minutes" className="rf-input" inputMode="numeric" value={minutes} onChange={e => setMinutes(digits(e.target.value))} /></div>
        {withQuestions && <div className="rf-field"><label htmlFor="log-correct">Acertos</label><input id="log-correct" className="rf-input" inputMode="numeric" value={correct} onChange={e => setCorrect(digits(e.target.value))} /></div>}
        {withQuestions && <div className="rf-field"><label htmlFor="log-total">Questões</label><input id="log-total" className="rf-input" inputMode="numeric" value={total} onChange={e => setTotal(digits(e.target.value))} /></div>}
      </div>
      {invalid && <p role="alert" className="rf-alert rf-alert-error">Acertos não podem passar do total de questões.</p>}

      {withQuestions && t > 0 && !invalid && (
        <div className="rf-log-score">
          <strong className="rf-num">{Math.round((c / t) * 100)}%</strong>
          <span>{topic || isNewTopic ? (rating ? <>Nota do FSRS-7: <b>{RATING_LABELS[rating]}</b>.</> : 'Com menos de 5 questões, escolha abaixo como foi.') : 'Sem tema, conta nas estatísticas mas não agenda revisão.'}</span>
        </div>
      )}
      {(makesReview || newWithQuestions) && (
        <div className="rf-field">
          <Segmented label="Como foi" value={manual ?? (auto ? (String(auto) as `${ReviewRating}`) : ('' as `${ReviewRating}`))} options={RATINGS} onChange={setManual} />
        </div>
      )}

      {wrong > 0 && (
        <fieldset className="rf-reasons">
          <legend>Por que errei? <span className="rf-muted rf-num">({reasonsUsed} de {wrong})</span></legend>
          <div>
            {ERROR_REASONS.map(r => (
              <label key={r.id} className="rf-reason" data-on={(errors[r.id] ?? 0) > 0} title={r.hint}>
                <span>{r.label}</span>
                <input type="number" min={0} max={wrong} inputMode="numeric" value={errors[r.id] ?? ''} aria-label={`Erros: ${r.label}`}
                  onChange={e => setErrors(prev => ({ ...prev, [r.id as ErrorReason]: Math.min(wrong, Number(digits(e.target.value)) || 0) }))} />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {withQuestions && (
        <div className="rf-field">
          <label htmlFor="log-notes">Caderno de erros</label>
          <textarea id="log-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="O que confundiu? Volta na próxima revisão e na reta final." />
        </div>
      )}

      <Button type="submit" variant="primary" icon="check" disabled={!canSave}>Salvar</Button>
    </form>
  );
}

export function LogSheet({ prefill, onClose }: { prefill: LogPrefill | null; onClose: () => void }) {
  return (
    <Sheet open={prefill !== null} title="Registrar estudo" onClose={onClose}>
      {prefill && <LogForm key={JSON.stringify(prefill)} prefill={prefill} onClose={onClose} />}
    </Sheet>
  );
}
