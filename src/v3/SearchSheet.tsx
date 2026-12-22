import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useCollection } from './data/useCollection';
import { useOverlays } from './overlayContext';
import { subjectPath } from './SubjectLink';
import { SIDEBAR } from './tabs';
import { Sheet } from './ui/components';
import { Icon, type IconName } from './ui/Icon';

// Search over the whole app (Ctrl K): screens, subjects, lessons, topics, decks and plans. Empty, it
// lists the screens, which on phones is the shortest way to the ones outside the tab bar.

interface Hit { id: string; icon: IconName; title: string; detail?: string; run: () => void }
interface Group { title: string; hits: Hit[] }

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const dayMonth = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });

const SCREENS: { path: string; label: string; icon: IconName }[] = [
  ...SIDEBAR,
  { path: 'cronograma/agenda', label: 'Agenda', icon: 'calendar' },
  { path: 'cronograma/prontos', label: 'Cronogramas prontos', icon: 'book' },
  { path: 'cronograma/edital', label: 'Plano pelo edital', icon: 'target' },
  { path: 'ajustes', label: 'Ajustes', icon: 'settings' },
];

export function SearchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lessons = useCollection('lessons');
  const topics = useCollection('topics');
  const subjects = useCollection('subjects');
  const schedules = useCollection('schedules');
  const decks = useCollection('decks');
  const navigate = useNavigate();
  const { openLesson, openTopic } = useOverlays();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setQuery(''); requestAnimationFrame(() => input.current?.focus()); } }, [open]);

  const groups = useMemo<Group[]>(() => {
    if (!open) return [];
    const q = normalize(query.trim());
    const go = (path: string) => () => { onClose(); navigate(path, { viewTransition: true }); };
    const screens = SCREENS.filter(s => !q || normalize(s.label).includes(q))
      .map(s => ({ id: s.path, icon: s.icon, title: s.label, run: go(`/${s.path}`) }));
    if (!q) return [{ title: 'Ir para', hits: screens }];
    const subjectName = new Map(subjects?.map(s => [s.id, s.name]));
    const matches = (...parts: (string | undefined)[]) => normalize(parts.join(' ')).includes(q);
    return [
      { title: 'Matérias', hits: (subjects ?? []).filter(s => matches(s.name)).slice(0, 6)
        .map(s => ({ id: s.id, icon: 'target' as const, title: s.name, run: go(subjectPath(s.id)) })) },
      { title: 'Temas', hits: (topics ?? []).filter(t => matches(t.title, subjectName.get(t.subjectId), t.notes)).slice(0, 12)
        .map(t => ({ id: t.id, icon: 'review' as const, title: t.title, detail: `${subjectName.get(t.subjectId) ?? t.subjectId}${t.memory ? ` · revisão ${dayMonth(t.memory.dueAt)}` : ''}`, run: () => { onClose(); openTopic(t.id); } })) },
      { title: 'Aulas', hits: (lessons ?? []).filter(l => matches(l.title, subjectName.get(l.subjectId), l.teacher))
        .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')).slice(0, 20)
        .map(l => ({ id: l.id, icon: l.status === 'done' ? 'check' as const : 'book' as const, title: l.title, detail: `${subjectName.get(l.subjectId) ?? l.subjectId}${l.date ? ` · ${dayMonth(l.date)}` : ''}`, run: () => { onClose(); openLesson(l.id); } })) },
      { title: 'Flashcards', hits: (decks ?? []).filter(d => matches(d.title, subjectName.get(d.subjectId ?? ''))).slice(0, 6)
        .map(d => ({ id: d.id, icon: 'cards' as const, title: d.title, run: go(`/flashcards/${d.id}`) })) },
      { title: 'Cronogramas', hits: (schedules ?? []).filter(s => matches(s.title)).slice(0, 5)
        .map(s => ({ id: s.id, icon: 'calendar' as const, title: s.title, run: go(`/cronograma/${encodeURIComponent(s.id)}`) })) },
      { title: 'Telas', hits: screens },
    ].filter(g => g.hits.length > 0);
  }, [open, query, lessons, topics, subjects, schedules, decks, navigate, onClose, openLesson, openTopic]);

  return (
    <Sheet open={open} title="Buscar" onClose={onClose}>
      <label className="rf-search-field">
        <Icon name="search" size={18} />
        <span className="rf-sr">Buscar em todo o app</span>
        <input ref={input} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Aulas, temas, matérias, telas" />
      </label>
      {query.trim() && groups.length === 0 && <p className="rf-muted">Nada encontrado para “{query.trim()}”.</p>}
      {groups.map(g => (
        <section key={g.title} className="rf-search-group" aria-label={g.title}>
          <h3>{g.title}</h3>
          <ul className="rf-group-list">
            {g.hits.map(h => (
              <li key={h.id}>
                <button type="button" className="rf-cell rf-cell-button" onClick={h.run}>
                  <Icon name={h.icon} size={18} />
                  <span className="rf-cell-stack"><span>{h.title}</span>{h.detail && <small>{h.detail}</small>}</span>
                  <Icon name="chevronRight" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
