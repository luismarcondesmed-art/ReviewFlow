import { createContext, type ReactNode, use, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Lesson } from '../domain/entities';
import { useCollection } from './data/useCollection';
import { useLessonActions } from './data/useLessonActions';
import { type LogPrefill, LogSheet } from './LogSheet';
import { Button, formatMinutes, Priority, Sheet, SubjectChip } from './ui/components';
import { Icon } from './ui/Icon';

// App-wide sheets: lesson details (opened from any list), search (⌘K) and "Registrar estudo".

interface Overlays { openLesson: (id: string) => void; openSearch: () => void; openLog: (prefill?: LogPrefill) => void }
const OverlayContext = createContext<Overlays>({ openLesson: () => {}, openSearch: () => {}, openLog: () => {} });
export const useOverlays = () => use(OverlayContext);

const longDate = (date?: string) => date
  ? new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  : 'Sem data';

function LessonSheet({ lessonId, onClose }: { lessonId: string | null; onClose: () => void }) {
  const lessons = useCollection('lessons');
  const subjects = useCollection('subjects');
  const schedules = useCollection('schedules');
  const actions = useLessonActions();
  const lesson = lessonId ? lessons?.find(l => l.id === lessonId) : undefined;
  const subject = lesson ? subjects?.find(s => s.id === lesson.subjectId) : undefined;
  const schedule = lesson ? schedules?.find(s => s.id === lesson.scheduleId) : undefined;
  const block = lesson ? schedule?.blocks.find(b => b.id === lesson.blockId) : undefined;
  const done = lesson?.status === 'done';

  return (
    <Sheet open={Boolean(lesson)} title="Aula" onClose={onClose}>
      {lesson && (
        <div className="rf-detail">
          <div className="rf-detail-head">
            <SubjectChip id={lesson.subjectId} name={subject?.name ?? lesson.subjectId} colour={subject?.color} />
            <p className="rf-detail-title">{lesson.title}</p>
            {schedule && <p className="rf-muted">{schedule.title}{block?.title ? ` · ${block.title}` : ''}</p>}
          </div>
          <ul className="rf-group-list">
            <li className="rf-cell"><Icon name="calendar" size={18} /><span>Data</span><span className="rf-cell-value">{longDate(lesson.date)}</span></li>
            {lesson.durationMinutes ? <li className="rf-cell"><Icon name="clock" size={18} /><span>Duração</span><span className="rf-cell-value">{formatMinutes(lesson.durationMinutes)}</span></li> : null}
            {lesson.priority && <li className="rf-cell"><Icon name="target" size={18} /><span>Prioridade</span><span className="rf-cell-value"><Priority value={lesson.priority} /></span></li>}
            {lesson.teacher && <li className="rf-cell"><Icon name="book" size={18} /><span>Professor</span><span className="rf-cell-value">{lesson.teacher}</span></li>}
            {lesson.link && (
              <li className="rf-cell">
                <Icon name="link" size={18} /><span>Material</span>
                <a className="rf-cell-value" href={lesson.link} target="_blank" rel="noreferrer">Abrir</a>
              </li>
            )}
          </ul>
          {lesson.notes && <p className="rf-detail-notes">{lesson.notes}</p>}
          <div className="rf-detail-actions">
            <Button variant={done ? 'secondary' : 'primary'} icon={done ? 'undo' : 'check'} onClick={() => { actions.toggle(lesson); if (!done) onClose(); }}>
              {done ? 'Reabrir' : 'Concluir'}
            </Button>
            {!done && <Button icon="forward" onClick={() => { actions.postpone(lesson); onClose(); }}>Adiar um dia</Button>}
          </div>
        </div>
      )}
    </Sheet>
  );
}

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function SearchSheet({ open, onClose, onLesson }: { open: boolean; onClose: () => void; onLesson: (lesson: Lesson) => void }) {
  const lessons = useCollection('lessons');
  const subjects = useCollection('subjects');
  const schedules = useCollection('schedules');
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setQuery(''); requestAnimationFrame(() => input.current?.focus()); } }, [open]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return { lessons: [], schedules: [] };
    const subjectName = new Map(subjects?.map(s => [s.id, s.name]));
    return {
      lessons: (lessons ?? [])
        .filter(l => normalize(`${l.title} ${subjectName.get(l.subjectId) ?? ''} ${l.teacher ?? ''}`).includes(q))
        .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
        .slice(0, 30),
      schedules: (schedules ?? []).filter(s => normalize(s.title).includes(q)).slice(0, 5),
    };
  }, [query, lessons, subjects, schedules]);
  const subjectName = new Map(subjects?.map(s => [s.id, s.name]));

  return (
    <Sheet open={open} title="Buscar" onClose={onClose}>
      <label className="rf-search-field">
        <Icon name="search" size={18} />
        <span className="rf-sr">Buscar aulas e cronogramas</span>
        <input ref={input} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Aulas, matérias, cronogramas" />
      </label>
      {query.trim() && results.lessons.length === 0 && results.schedules.length === 0 && (
        <p className="rf-muted">Nada encontrado para “{query.trim()}”.</p>
      )}
      {results.schedules.length > 0 && (
        <ul className="rf-group-list" aria-label="Cronogramas encontrados">
          {results.schedules.map(s => (
            <li key={s.id}>
              <button type="button" className="rf-cell rf-cell-button" onClick={() => { onClose(); navigate(`/cronograma/${encodeURIComponent(s.id)}`); }}>
                <Icon name="calendar" size={18} /><span>{s.title}</span><Icon name="chevronRight" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {results.lessons.length > 0 && (
        <ul className="rf-group-list" aria-label="Aulas encontradas">
          {results.lessons.map(l => (
            <li key={l.id}>
              <button type="button" className="rf-cell rf-cell-button" onClick={() => onLesson(l)}>
                <Icon name={l.status === 'done' ? 'check' : 'book'} size={18} />
                <span className="rf-cell-stack">
                  <span>{l.title}</span>
                  <small>{subjectName.get(l.subjectId) ?? l.subjectId}{l.date ? ` · ${new Date(`${l.date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}` : ''}</small>
                </span>
                <Icon name="chevronRight" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [log, setLog] = useState<LogPrefill | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const value = useMemo<Overlays>(() => ({ openLesson: setLessonId, openSearch: () => setSearching(true), openLog: (prefill = {}) => setLog(prefill) }), []);
  return (
    <OverlayContext value={value}>
      {children}
      <SearchSheet open={searching} onClose={() => setSearching(false)} onLesson={l => { setSearching(false); setLessonId(l.id); }} />
      <LessonSheet lessonId={lessonId} onClose={() => setLessonId(null)} />
      <LogSheet prefill={log} onClose={() => setLog(null)} />
    </OverlayContext>
  );
}
