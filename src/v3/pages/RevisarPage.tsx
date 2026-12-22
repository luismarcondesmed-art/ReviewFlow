import { deckCounts } from '../../domain/flashcards';
import { useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Review, Subject } from '../../domain/entities';
import { accuracy, daysLate, focusList, questionStats, retrievability } from '../data/memory';
import { hardSubjects } from '../data/stats';
import { useStudyActions } from '../data/study';
import { useCollection } from '../data/useCollection';
import { useToday } from '../data/useToday';
import { pct, TopicRow } from '../ReviewSheet';
import { InsetGroup, LargeTitle, Widget } from '../ui/apple';
import { Button, Help, Sheet, plural } from '../ui/components';
import { Icon } from '../ui/Icon';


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


export function RevisarPage() {
  const today = useToday();
  const topics = useCollection('topics');
  const reviews = useCollection('reviews');
  const subjects = useCollection('subjects');
  const lessons = useCollection('lessons');
  const sessions = useCollection('sessions') ?? [];
  const exams = useCollection('exams') ?? [];
  const flash = deckCounts(useCollection('cards') ?? [], today);
  const study = useStudyActions();
  const [adding, setAdding] = useState(false);

  const subjectById = new Map(subjects?.map(s => [s.id, s]));
  const all = topics ?? [];
  const due = all.filter(t => t.memory && t.memory.dueAt <= today)
    .sort((a, b) => daysLate(b.memory, today) - daysLate(a.memory, today) || (retrievability(a.memory, today) ?? 1) - (retrievability(b.memory, today) ?? 1));
  const soon = all.filter(t => t.memory && t.memory.dueAt > today && t.memory.dueAt <= addDays(today, 7))
    .sort((a, b) => (a.memory?.dueAt ?? '').localeCompare(b.memory?.dueAt ?? ''));
  const stats = questionStats(all, reviews ?? [], sessions);
  const month = questionStats(all, reviews ?? [], sessions, addDays(today, -29)).all;
  const focus = focusList(all, reviews ?? [], today, 5, hardSubjects(exams));
  const topicIds = new Set(all.map(t => t.id));
  const missing = (lessons ?? []).filter(l => l.status === 'done' && !topicIds.has(`t~${l.id}`));
  // Same count as the goals in Hoje: every topic review, with or without questions, except the first study.
  const doneToday = (reviews ?? []).filter((r: Review) => r.date === today && r.targetKind === 'topic' && !r.id.endsWith('~0')).length;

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
          : due.length === 0 ? <li className="rf-cell rf-cell-empty">{all.length ? 'Nenhuma revisão para hoje.' : <span>Conclua aulas do <Link to="/cronograma" viewTransition>plano</Link> para que elas entrem aqui com revisões agendadas.</span>}</li>
          : due.map(t => <li key={t.id}><TopicRow topic={t} subject={subjectById.get(t.subjectId)} today={today} score={stats.byTopic.get(t.id)} /></li>)}
      </InsetGroup>

      {focus.length > 0 && (
        <InsetGroup
          id="focar-title" title="Onde focar"
          trailing={<Help title="onde focar"><p>Temas em que uma revisão rende mais agora: erram mais nas questões, têm maior risco de esquecimento pelo FSRS-7, estão atrasados ou são de alta importância.</p></Help>}
        >
          {focus.map(f => <li key={f.topic.id}><TopicRow topic={f.topic} subject={subjectById.get(f.topic.subjectId)} today={today} score={stats.byTopic.get(f.topic.id)} reasons={f.reasons} /></li>)}
        </InsetGroup>
      )}

      {soon.length > 0 && (
        <InsetGroup id="semana-rev-title" title="Próximos 7 dias" trailing={<Link to="/cronograma/agenda" className="rf-btn rf-btn-ghost" viewTransition>Agenda</Link>}>
          {soon.slice(0, 8).map(t => <li key={t.id}><TopicRow topic={t} subject={subjectById.get(t.subjectId)} today={today} score={stats.byTopic.get(t.id)} /></li>)}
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

      <NewTopicSheet open={adding} onClose={() => setAdding(false)} subjects={subjects ?? []} />
    </div>
  );
}
