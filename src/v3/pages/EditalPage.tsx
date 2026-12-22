import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { importSchedule } from '../../data/repository';
import { type EditalSubject, parseEdital } from '../../domain/edital/parse';
import { planEdital, REVIEW_SHARE } from '../../domain/edital/plan';
import { defaultProfile } from '../../domain/entities';
import type { SchedulePriority } from '../../domain/schedule/format';
import { parseSchedule } from '../../domain/schedule/validate';
import { useRepository } from '../data/RepositoryProvider';
import { rescheduleAll } from '../data/study';
import { useProfile } from '../data/useProfile';
import { useToday } from '../data/useToday';
import { useToast } from '../ui/toast';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { Button, Help, Segmented, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { IMPORTANCE } from '../ui/importance';

// Plan from an edital: paste the "conteúdo programático", check the discipline → topic tree the reader
// found (rename, set importance, drop what will not be studied), choose the deadline and create a plan.

const FINAL_WEEKS = [0, 2, 4, 6, 8].map(n => ({ id: String(n), label: n ? `${n} sem.` : 'Sem' }));
const MINUTES = [30, 45, 60, 90, 120].map(n => ({ id: String(n), label: n < 60 ? `${n} min` : `${n / 60} h`.replace('.5', ',5') }));
const SHOWN = 6;

const day = (d?: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '') : '');

function SubjectEditor({ subject, onChange, onRemove }: { subject: EditalSubject; onChange: (s: EditalSubject) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const shown = open ? subject.topics : subject.topics.slice(0, SHOWN);
  return (
    <InsetGroup
      id={`disc-${subject.id}`} title={subject.name}
      trailing={<span className="rf-count">{plural(subject.topics.length, 'tema', 'temas')}{subject.questions ? ` · ${subject.questions} questões` : ''}</span>}
    >
      <li className="rf-cell rf-edital-head">
        <label className="rf-sr" htmlFor={`nome-${subject.id}`}>Nome da disciplina</label>
        <input id={`nome-${subject.id}`} className="rf-cell-input" value={subject.name} onChange={e => onChange({ ...subject, name: e.target.value })} />
        <label className="rf-sr" htmlFor={`peso-${subject.id}`}>Importância de {subject.name}</label>
        <select
          id={`peso-${subject.id}`} className="rf-input rf-input-compact" value={subject.priority}
          onChange={e => {
            const priority = e.target.value as SchedulePriority;
            onChange({ ...subject, priority, topics: subject.topics.map(t => ({ ...t, priority })) });
          }}
        >
          {IMPORTANCE.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <button type="button" className="rf-icon-button" aria-label={`Remover ${subject.name}`} onClick={onRemove}><Icon name="trash" size={16} /></button>
      </li>
      {shown.map(t => (
        <li key={t.id} className="rf-cell rf-edital-topic">
          <span className="rf-cell-stack">
            <span className="rf-cell-title">{t.title}</span>
            {t.group && <small>{t.group}</small>}
          </span>
          <select
            className="rf-input rf-input-compact" aria-label={`Importância de ${t.title}`} value={t.priority}
            onChange={e => onChange({ ...subject, topics: subject.topics.map(x => (x.id === t.id ? { ...x, priority: e.target.value as SchedulePriority } : x)) })}
          >
            {IMPORTANCE.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <button type="button" className="rf-icon-button" aria-label={`Remover ${t.title}`} onClick={() => onChange({ ...subject, topics: subject.topics.filter(x => x.id !== t.id) })}>
            <Icon name="close" size={16} />
          </button>
        </li>
      ))}
      {subject.topics.length > SHOWN && (
        <li><button type="button" className="rf-cell rf-cell-button rf-more" onClick={() => setOpen(!open)}>{open ? 'Mostrar menos' : `Mostrar todos (${subject.topics.length})`}</button></li>
      )}
    </InsetGroup>
  );
}

export function EditalPage() {
  const { repo } = useRepository();
  const profile = useProfile()?.profile;
  const today = useToday();
  const toast = useToast();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [subjects, setSubjects] = useState<EditalSubject[] | null>(null);
  const [title, setTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [start, setStart] = useState(today);
  const [finalWeeks, setFinalWeeks] = useState('4');
  const [minutes, setMinutes] = useState('60');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exam = examDate || profile?.examDate || '';
  const planTitle = title.trim() || profile?.examName || 'Meu edital';
  const weeklyMinutes = (profile ?? defaultProfile(0)).weeklyMinutes;
  const plan = subjects?.length
    ? planEdital(subjects, {
      title: planTitle, source: 'Edital', start, examDate: exam || undefined,
      finalWeeks: Number(finalWeeks), minutesPerTopic: Number(minutes), capacity: { weeklyMinutes },
    })
    : null;

  function read() {
    const found = parseEdital(text);
    if (found.length === 0) { setError('Não encontrei disciplinas nem temas. Confira se colou o conteúdo programático.'); return; }
    setError(null);
    setSubjects(found);
  }

  function cutLow() {
    setSubjects(s => s?.map(x => ({ ...x, topics: x.topics.filter(t => t.priority !== 'low' && t.priority !== 'optional') })).filter(x => x.topics.length) ?? null);
  }

  async function create() {
    if (!plan) return;
    setBusy(true);
    setError(null);
    try {
      const parsed = parseSchedule(JSON.stringify(plan.schedule));
      if (!parsed.ok) throw new Error(parsed.errors[0]?.message ?? 'Plano inválido');
      const { stats, schedule } = await importSchedule(repo, parsed.schedule, { origin: 'edital' });
      if (profile && ((exam && !profile.examDate) || !profile.examName)) {
        const [next] = repo.put('profile', [{ ...profile, ...(exam && !profile.examDate ? { examDate: exam } : {}), ...(!profile.examName ? { examName: planTitle } : {}) }]).rows;
        // The exam date shapes every review already scheduled (reta final).
        if (next.examDate !== profile.examDate) void rescheduleAll(repo, next);
      }
      toast({ message: `Plano criado: ${plural(stats.added, 'tema', 'temas')} até ${day(plan.firstPassEnd)}.` });
      navigate(`/cronograma/${encodeURIComponent(schedule.id)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const noTime = weeklyMinutes.every(m => m <= 0);

  return (
    <div className="rf-page">
      <Link to="/cronograma" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Plano de estudo</Link>
      <LargeTitle title="Plano pelo edital" eyebrow="Adicionar" />

      <section className="rf-section" aria-labelledby="colar-title">
        <h2 id="colar-title" className="rf-section-title">1. Conteúdo do edital</h2>
        <div className="rf-field">
          <label htmlFor="edital-text">
            Cole o conteúdo programático{' '}
            <Help title="como colar o edital">
              <p>Copie do PDF a parte "Conteúdo programático": o nome de cada disciplina seguido dos tópicos.</p>
              <p>O leitor reconhece títulos em maiúsculas, numeração (1., 1.1, 2 –) e tópicos separados por ponto e vírgula. Depois você confere e corrige tudo na tela.</p>
            </Help>
          </label>
          <textarea id="edital-text" rows={subjects ? 4 : 10} value={text} onChange={e => setText(e.target.value)} placeholder={'LÍNGUA PORTUGUESA (10 questões): 1. Interpretação de textos. 2. Ortografia...\nCONHECIMENTOS ESPECÍFICOS: ...'} />
        </div>
        <Button variant={subjects ? 'secondary' : 'primary'} icon="sparkles" disabled={!text.trim()} onClick={read}>{subjects ? 'Ler de novo' : 'Ler edital'}</Button>
      </section>

      {error && <p role="alert" className="rf-alert rf-alert-error">{error}</p>}

      {subjects && (
        <>
          <section className="rf-section" aria-labelledby="conferir-title">
            <h2 id="conferir-title" className="rf-section-title">2. Confira disciplinas e temas</h2>
            <p className="rf-muted rf-small">Ajuste a importância (temas mais importantes vêm antes e são revistos com mais frequência) e remova o que não vai estudar.</p>
          </section>
          {subjects.map((s, i) => (
            <SubjectEditor
              key={s.id} subject={s}
              onChange={next => setSubjects(list => list?.map((x, j) => (j === i ? next : x)) ?? null)}
              onRemove={() => setSubjects(list => list?.filter((_, j) => j !== i) ?? null)}
            />
          ))}

          <section className="rf-section" aria-labelledby="prazo-title">
            <h2 id="prazo-title" className="rf-section-title">3. Prazo</h2>
            <div className="rf-field-row">
              <div className="rf-field">
                <label htmlFor="edital-title">Nome do plano</label>
                <input id="edital-title" className="rf-input" value={title} placeholder={profile?.examName || 'Meu edital'} onChange={e => setTitle(e.target.value)} />
              </div>
              <div className="rf-field">
                <label htmlFor="edital-exam">Data da prova</label>
                <input id="edital-exam" className="rf-input" type="date" value={exam} onChange={e => setExamDate(e.target.value)} />
              </div>
            </div>
            <div className="rf-field">
              <label htmlFor="edital-start">Começar em</label>
              <input id="edital-start" className="rf-input" type="date" value={start} onChange={e => setStart(e.target.value || today)} />
            </div>
            <Segmented label="Reta final (só revisões e questões)" value={finalWeeks} options={FINAL_WEEKS} onChange={setFinalWeeks} />
            <Segmented label="Tempo por tema" value={minutes} options={MINUTES} onChange={setMinutes} />
          </section>

          {plan && (
            <section className="rf-card rf-plan-summary" aria-labelledby="resumo-title">
              <h2 id="resumo-title" className="rf-card-title">Resumo do plano</h2>
              {noTime ? (
                <p className="rf-pace-note" data-tone="warn">Defina em Ajustes quanto tempo você tem por dia da semana para o app distribuir os temas.</p>
              ) : (
                <>
                  <p className="rf-plan-big"><strong className="rf-num">{plan.topics}</strong> temas · 1ª passada até <strong>{day(plan.firstPassEnd)}</strong></p>
                  <p className="rf-muted rf-small">
                    {Math.round((1 - REVIEW_SHARE) * 100)}% do seu tempo de cada dia vai para temas novos e o resto para as revisões do FSRS-7.
                    {plan.target ? ` A reta final começa em ${day(plan.target)}.` : ' Sem data da prova, o plano não tem reta final.'}
                  </p>
                  {plan.fits ? (
                    plan.target && <p className="rf-pace-note" data-tone="ok">Cabe no prazo: a 1ª passada termina antes da reta final.</p>
                  ) : (
                    <div className="rf-pace-note" data-tone="warn">
                      <p>Não cabe: a 1ª passada passa da reta final. Diminua o tempo por tema, aumente as horas em Ajustes{plan.cuttable ? ' ou tire os temas de peso baixo' : ''}.</p>
                      {plan.cuttable > 0 && <Button variant="secondary" onClick={cutLow}>Tirar {plural(plan.cuttable, 'tema', 'temas')} de peso baixo</Button>}
                    </div>
                  )}
                </>
              )}
              <Button variant="primary" icon="plus" busy={busy} disabled={noTime || plan.topics === 0} onClick={() => void create()}>{busy ? 'Criando…' : 'Criar plano'}</Button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
