import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { type Exam, newId } from '../../domain/entities';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';
import { examScore } from '../data/stats';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle, ProgressRing, SwipeRow, Widget } from '../ui/apple';
import { Button, Help, Sheet, SubjectChip, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';
import { subjectPath } from '../SubjectLink';

const longDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');

export function ExamSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { repo } = useRepository();
  const subjects = useCollection('subjects');
  const today = useToday();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [total, setTotal] = useState('');
  const [correct, setCorrect] = useState('');
  const [hard, setHard] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  // The sheet stays mounted: each time it opens, the date starts on today (the app may stay open for days).
  useEffect(() => { if (open) setDate(today); }, [open, today]);
  const t = Number(total);
  const c = Number(correct);
  const valid = Boolean(title.trim()) && t > 0 && correct !== '' && c <= t;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const id = newId();
    const exam: Omit<Exam, 'createdAt' | 'updatedAt'> = {
      id, title: title.trim(), date, total: t, correct: c,
      ...(hard.length ? { subjectIds: hard } : {}), ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    repo.put('exams', [exam]);
    toast({ message: `Simulado registrado: ${Math.round((c / t) * 100)}%`, undo: () => repo.remove('exams', [id]) });
    setTitle(''); setTotal(''); setCorrect(''); setHard([]); setNotes('');
    onClose();
  }

  const toggle = (id: string) => setHard(h => (h.includes(id) ? h.filter(x => x !== id) : [...h, id]));

  return (
    <Sheet open={open} title="Registrar simulado" onClose={onClose}>
      <form className="rf-section" onSubmit={save}>
        <div className="rf-field"><label htmlFor="exam-title">Nome</label><input id="exam-title" className="rf-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Simulado ENARE 1" /></div>
        <div className="rf-field"><label htmlFor="exam-date">Data</label><input id="exam-date" className="rf-input" type="date" value={date} onChange={e => setDate(e.target.value || today)} /></div>
        <div className="rf-field-row">
          <div className="rf-field"><label htmlFor="exam-correct">Acertos</label><input id="exam-correct" className="rf-input" inputMode="numeric" value={correct} onChange={e => setCorrect(e.target.value.replace(/\D/g, ''))} /></div>
          <div className="rf-field"><label htmlFor="exam-total">Questões</label><input id="exam-total" className="rf-input" inputMode="numeric" value={total} onChange={e => setTotal(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        {t > 0 && c > t && <p role="alert" className="rf-alert rf-alert-error">Acertos não podem passar do total de questões.</p>}
        {subjects && subjects.length > 0 && (
          <fieldset className="rf-tokens">
            <legend>Matérias com mais dificuldade</legend>
            <div>
              {subjects.map(s => (
                <label key={s.id} className="rf-token">
                  <input type="checkbox" checked={hard.includes(s.id)} onChange={() => toggle(s.id)} />
                  <span>{s.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="rf-field"><label htmlFor="exam-notes">Anotações</label><textarea id="exam-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="O que errou, o que revisar. Vai para o caderno de erros." /></div>
        <Button type="submit" variant="primary" icon="check" disabled={!valid}>Salvar</Button>
      </form>
    </Sheet>
  );
}

export function SimuladosPage() {
  const { repo } = useRepository();
  const exams = useCollection('exams');
  const subjects = useCollection('subjects');
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const sorted = [...(exams ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const chrono = [...sorted].reverse().slice(-12);
  const scores = sorted.map(examScore);
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : undefined;
  const best = scores.length ? Math.max(...scores) : undefined;
  const delta = scores.length >= 2 ? scores[0] - scores[1] : undefined;
  const subjectName = new Map(subjects?.map(s => [s.id, s]));

  // Subjects marked as hard most often: where to focus revisions.
  const hardCount = new Map<string, number>();
  for (const e of sorted) for (const id of e.subjectIds ?? []) hardCount.set(id, (hardCount.get(id) ?? 0) + 1);
  const hardest = [...hardCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  function remove(e: Exam) {
    repo.remove('exams', [e.id]);
    toast({ message: `“${e.title}” apagado`, undo: () => repo.put('exams', [e]) });
  }

  return (
    <div className="rf-page">
      <Link to="/progresso" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Progresso</Link>
      <LargeTitle
        title="Simulados" eyebrow="Desempenho em provas"
        trailing={<button type="button" className="rf-glass-circle rf-accent-circle" aria-label="Registrar simulado" onClick={() => setOpen(true)}><Icon name="plus" /></button>}
      />

      <div className="rf-widgets">
        <Widget title="Média" icon="target" tint="var(--ring-3)">
          <p className="rf-widget-number rf-num">{average ?? '—'}{average !== undefined && <small>%</small>}</p>
          <p className="rf-widget-caption">{plural(sorted.length, 'simulado', 'simulados')}</p>
        </Widget>
        <Widget title="Melhor" icon="trophy" tint="var(--subject-4)">
          <p className="rf-widget-number rf-num">{best ?? '—'}{best !== undefined && <small>%</small>}</p>
          <p className="rf-widget-caption">{best !== undefined ? sorted[scores.indexOf(best)].title : 'nenhum ainda'}</p>
        </Widget>
        <Widget title="Último" icon="chart" tint="var(--ring-2)" span={2}>
          <p className="rf-widget-number rf-num">
            {scores[0] ?? '—'}{scores[0] !== undefined && <small>%</small>}
            {delta !== undefined && <span className="rf-delta" data-up={delta >= 0}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}</span>}
          </p>
          <p className="rf-widget-caption">{sorted[0] ? `${sorted[0].title} · ${longDate(sorted[0].date)}` : 'registre o primeiro'}</p>
        </Widget>

        <section className="rf-widget rf-span-4" aria-labelledby="evolucao-title">
          <span className="rf-widget-title" id="evolucao-title">
            <Icon name="chart" size={15} /> Evolução
            <Help title="evolução"><p>Percentual de acertos dos últimos 12 simulados, do mais antigo ao mais recente.</p></Help>
          </span>
          {chrono.length === 0 ? <p className="rf-muted rf-small">O gráfico aparece depois do primeiro simulado.</p> : (
            <div className="rf-exam-chart" role="img" aria-label={`Acertos: ${chrono.map(e => `${examScore(e)}%`).join(', ')}`}>
              {chrono.map(e => (
                <div key={e.id} className="rf-exam-bar">
                  <small className="rf-num">{examScore(e)}</small>
                  <div><span style={{ blockSize: `${examScore(e)}%` }} /></div>
                  <small>{shortDate(e.date)}</small>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {hardest.length > 0 && (
        <InsetGroup id="dificuldade-title" title="Onde focar" footer="Matérias marcadas com mais dificuldade. As dos últimos 3 simulados sobem na lista “Onde focar” das revisões.">
          {hardest.map(([id, n]) => (
            <li key={id}>
              <Link to={subjectPath(id)} className="rf-cell rf-cell-button" viewTransition>
              <span className="rf-cell-stack"><SubjectChip id={id} name={subjectName.get(id)?.name ?? id} colour={subjectName.get(id)?.color} /></span>
              <span className="rf-cell-value rf-num">{n}×</span>
              <Icon name="chevronRight" size={16} />
              </Link>
            </li>
          ))}
        </InsetGroup>
      )}

      <InsetGroup id="historico-title" title="Histórico" footer={sorted.length ? 'Deslize para a esquerda para apagar.' : undefined}>
        {sorted.length === 0 ? (
          <li className="rf-cell rf-cell-empty">
            <Button variant="ghost" icon="plus" onClick={() => setOpen(true)}>Registrar o primeiro simulado</Button>
          </li>
        ) : sorted.map(e => (
          // SwipeRow is the list item itself.
          <SwipeRow key={e.id} trailing={{ label: 'Apagar', icon: 'trash', tone: 'danger', run: () => remove(e) }}>
              <div className="rf-cell">
                <ProgressRing value={e.total ? e.correct / e.total : 0} size={40} label="Acerto" />
                <span className="rf-cell-stack">
                  <span className="rf-cell-title">{e.title}</span>
                  <small className="rf-num">{e.correct}/{e.total} · {longDate(e.date)}{e.notes ? ` · ${e.notes}` : ''}</small>
                </span>
                <button type="button" className="rf-row-action" aria-label={`Apagar ${e.title}`} onClick={() => remove(e)}><Icon name="trash" size={15} /></button>
              </div>
          </SwipeRow>
        ))}
      </InsetGroup>

      <ExamSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
