import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { addDays } from '../../domain/dates';
import type { Card, ReviewRating } from '../../domain/entities';
import { deckCounts, exportCards, parseCards, studyQueue } from '../../domain/flashcards';
import { slug } from '../../domain/schedule/format';
import { useFlashcardActions } from '../data/flashcards';
import { RATING_LABELS } from '../data/memory';
import { useStudyActions } from '../data/study';
import { useCollection } from '../data/useCollection';
import { useToday } from '../data/useToday';
import { useOverlays } from '../overlayContext';
import { SubjectLink } from '../SubjectLink';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { Button, EmptyState, Skeleton, SubjectChip, plural } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';

// Flashcards: decks of front/back cards scheduled one by one by FSRS-7. Cards come in by hand or as
// pasted/opened text (one per line, like Anki's export), and go out the same way.


function dueLabel(card: Card, today: string) {
  if (!card.memory) return 'novo';
  if (card.memory.dueAt <= today) return 'para hoje';
  if (card.memory.dueAt === addDays(today, 1)) return 'amanhã';
  const days = Math.round((new Date(`${card.memory.dueAt}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86_400_000);
  return `em ${days} dias`;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ── Decks ─────────────────────────────────────────────────────────────── */

export function FlashcardsPage() {
  const decks = useCollection('decks');
  const cards = useCollection('cards');
  const subjects = useCollection('subjects') ?? [];
  const today = useToday();
  const actions = useFlashcardActions();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');

  const all = deckCounts(cards ?? [], today);
  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = actions.createDeck(title, subjectId || undefined);
    setTitle('');
    navigate(`/flashcards/${id}`, { viewTransition: true });
  };

  return (
    <div className="rf-page">
      <Link to="/revisar" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Revisões</Link>
      <LargeTitle
        title="Flashcards"
        eyebrow={cards ? `${plural(all.today, 'cartão', 'cartões')} para hoje · ${plural(all.total, 'cartão', 'cartões')}` : undefined}
        trailing={all.today > 0 ? <Link to="/flashcards/estudar" className="rf-btn rf-btn-primary" viewTransition><Icon name="cards" size={18} />Estudar tudo</Link> : undefined}
      />

      <form className="rf-card rf-deck-new" onSubmit={create}>
        <input className="rf-input" placeholder="Novo baralho, ex.: Farmacologia" aria-label="Nome do baralho" value={title} onChange={e => setTitle(e.target.value)} />
        <select className="rf-input" aria-label="Matéria do baralho" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
          <option value="">Sem matéria</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <Button type="submit" variant="primary" icon="plus" disabled={!title.trim()}>Criar</Button>
      </form>

      {!decks || !cards ? <Skeleton lines={4} />
        : decks.length === 0 ? (
          <EmptyState icon="cards" title="Nenhum baralho ainda">
            Crie um baralho acima e adicione cartões à mão ou cole uma lista (uma linha por cartão, frente e verso separados por tab ou ponto e vírgula).
          </EmptyState>
        ) : (
          <ul className="rf-deck-grid">
            {[...decks].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')).map(deck => {
              const c = deckCounts(cards.filter(card => card.deckId === deck.id), today);
              const subject = subjects.find(s => s.id === deck.subjectId);
              const learned = c.total ? (c.total - c.fresh) / c.total : 0;
              return (
                <li key={deck.id} className="rf-deck-tile" data-due={c.today > 0 || undefined}>
                  <Link to={`/flashcards/${deck.id}`} className="rf-deck-link" viewTransition>
                    <span className="rf-deck-title">{deck.title}</span>
                    {subject && <SubjectChip id={subject.id} name={subject.name} colour={subject.color} />}
                    <span className="rf-deck-meter" aria-hidden="true"><span style={{ inlineSize: `${learned * 100}%` }} /></span>
                    <span className="rf-deck-meta">{plural(c.total, 'cartão', 'cartões')} · {plural(c.total - c.fresh, 'estudado', 'estudados')}</span>
                  </Link>
                  {c.today > 0
                    ? <Link to={`/flashcards/${deck.id}/estudar`} className="rf-btn rf-btn-primary rf-deck-study" viewTransition aria-label={`Estudar ${deck.title}: ${c.today} para hoje`}><span className="rf-num">{c.today}</span> para hoje</Link>
                    : <span className="rf-deck-done"><Icon name="check" size={16} />{c.total ? 'Em dia' : 'Vazio'}</span>}
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}

/* ── One deck ──────────────────────────────────────────────────────────── */

function CardEditor({ initial, submitLabel, onSubmit, onCancel }: {
  initial?: { front: string; back: string }; submitLabel: string; onSubmit: (d: { front: string; back: string }) => void; onCancel?: () => void;
}) {
  const [front, setFront] = useState(initial?.front ?? '');
  const [back, setBack] = useState(initial?.back ?? '');
  const frontRef = useRef<HTMLTextAreaElement>(null);
  const ok = front.trim() && back.trim();
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!ok) return;
    onSubmit({ front, back });
    if (!initial) { setFront(''); setBack(''); frontRef.current?.focus(); }
  };
  const keys = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); };
  return (
    <form className="rf-card-editor" onSubmit={submit}>
      <label><span>Frente</span><textarea ref={frontRef} className="rf-input" rows={2} value={front} onChange={e => setFront(e.target.value)} onKeyDown={keys} placeholder="Pergunta" /></label>
      <label><span>Verso</span><textarea className="rf-input" rows={2} value={back} onChange={e => setBack(e.target.value)} onKeyDown={keys} placeholder="Resposta" /></label>
      <div className="rf-card-editor-actions">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancelar</Button>}
        <Button type="submit" variant="primary" disabled={!ok}>{submitLabel}</Button>
      </div>
    </form>
  );
}

export function DeckPage() {
  const { deckId = '' } = useParams();
  const decks = useCollection('decks');
  const cards = useCollection('cards', { field: 'deckId', equals: deckId });
  const subjects = useCollection('subjects') ?? [];
  const today = useToday();
  const actions = useFlashcardActions();
  const toast = useToast();
  const topics = useCollection('topics') ?? [];
  const { openTopic } = useOverlays();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'add' | 'import' | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [renaming, setRenaming] = useState(false);

  const deck = decks?.find(d => d.id === deckId);
  if (!decks || !cards) return <div className="rf-page"><Skeleton lines={5} /></div>;
  if (!deck) {
    return <div className="rf-page"><EmptyState icon="cards" title="Baralho não encontrado" action={<Link to="/flashcards" className="rf-btn rf-btn-secondary">Ver baralhos</Link>} /></div>;
  }

  const subject = subjects.find(s => s.id === deck.subjectId);
  const topic = topics.find(t => t.id === deck.topicId);
  const c = deckCounts(cards, today);
  const parsed = parseCards(paste);
  const sorted = [...cards].sort((a, b) => a.createdAt - b.createdAt);
  const importCards = () => {
    const n = actions.addCards(deck.id, parsed.cards).length;
    setPaste('');
    setMode(null);
    toast({ message: `${plural(n, 'cartão importado', 'cartões importados')}${parsed.skipped ? `, ${plural(parsed.skipped, 'linha ignorada', 'linhas ignoradas')}` : ''}.` });
  };
  const readFile = async (file?: File) => { if (file) { setPaste(await file.text()); setMode('import'); } };

  return (
    <div className="rf-page">
      <Link to="/flashcards" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Flashcards</Link>
      <LargeTitle
        title={deck.title}
        eyebrow={`${plural(c.total, 'cartão', 'cartões')} · ${c.due} para revisar · ${c.fresh} novos`}
        trailing={c.today > 0 ? <Link to={`/flashcards/${deck.id}/estudar`} className="rf-btn rf-btn-primary" viewTransition>Estudar {c.today}</Link> : undefined}
      >
        {(subject || topic) && (
          <div className="rf-deck-links">
            {subject && <SubjectLink id={subject.id} name={subject.name} colour={subject.color} />}
            {topic && <button type="button" className="rf-link-button" onClick={() => openTopic(topic.id)}>Tema: {topic.title}</button>}
          </div>
        )}
      </LargeTitle>

      <div className="rf-deck-toolbar" role="toolbar" aria-label="Ações do baralho">
        <Button icon="plus" variant={mode === 'add' ? 'primary' : 'secondary'} aria-pressed={mode === 'add'} onClick={() => setMode(mode === 'add' ? null : 'add')}>Adicionar cartão</Button>
        <Button icon="upload" variant={mode === 'import' ? 'primary' : 'secondary'} aria-pressed={mode === 'import'} onClick={() => setMode(mode === 'import' ? null : 'import')}>Importar</Button>
        <Button icon="forward" disabled={!cards.length} onClick={() => download(`${slug(deck.title) || 'baralho'}.txt`, exportCards(sorted))}>Exportar</Button>
        <Button icon="edit" variant="ghost" aria-pressed={renaming} onClick={() => setRenaming(!renaming)}>Editar baralho</Button>
      </div>

      {renaming && (
        <section className="rf-card rf-deck-edit" aria-label="Editar baralho">
          <input className="rf-input" aria-label="Nome do baralho" defaultValue={deck.title} onBlur={e => { const t = e.target.value.trim(); if (t && t !== deck.title) actions.updateDeck(deck, { title: t }); }} />
          <select className="rf-input" aria-label="Matéria do baralho" value={deck.subjectId ?? ''} onChange={e => actions.updateDeck(deck, { subjectId: e.target.value || undefined })}>
            <option value="">Sem matéria</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className="rf-input" aria-label="Tema do baralho" value={topic?.id ?? ''} onChange={e => actions.updateDeck(deck, { topicId: e.target.value || undefined })}>
            <option value="">Sem tema</option>
            {topics.filter(t => !deck.subjectId || t.subjectId === deck.subjectId || t.id === deck.topicId).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
          <Button variant="danger" icon="trash" onClick={() => { void actions.deleteDeck(deck); navigate('/flashcards', { viewTransition: true }); }}>Excluir baralho</Button>
        </section>
      )}

      {mode === 'add' && (
        <section className="rf-card" aria-label="Novo cartão">
          <CardEditor submitLabel="Adicionar" onSubmit={d => { actions.addCards(deck.id, [d]); toast({ message: 'Cartão adicionado.' }); }} />
          <p className="rf-muted rf-small">Ctrl + Enter adiciona e já abre o próximo.</p>
        </section>
      )}

      {mode === 'import' && (
        <section className="rf-card rf-deck-import" aria-label="Importar cartões">
          <textarea
            className="rf-input" rows={6} aria-label="Cartões para importar" value={paste} onChange={e => setPaste(e.target.value)}
            placeholder={'Uma linha por cartão:\nCapital da França\tParis\nH2O ; água'}
          />
          <div className="rf-deck-import-actions">
            <label className="rf-btn rf-btn-ghost rf-file-btn">
              <Icon name="upload" size={18} />Abrir arquivo
              <input type="file" accept=".txt,.tsv,.csv,text/plain" aria-label="Abrir arquivo de cartões" onChange={e => void readFile(e.target.files?.[0])} />
            </label>
            <span className="rf-muted rf-small" aria-live="polite">
              {paste.trim() ? `${plural(parsed.cards.length, 'cartão', 'cartões')}${parsed.skipped ? ` · ${plural(parsed.skipped, 'linha', 'linhas')} sem frente e verso` : ''}` : 'Tab, “;” ou “|” separam frente e verso. Exportação do Anki funciona.'}
            </span>
            <Button variant="primary" disabled={!parsed.cards.length} onClick={importCards}>Importar {parsed.cards.length || ''}</Button>
          </div>
        </section>
      )}

      <InsetGroup id="cards-title" title="Cartões" trailing={<span className="rf-count">{cards.length}</span>}>
        {sorted.length === 0 ? <li className="rf-cell rf-cell-empty">Nenhum cartão. Use “Adicionar cartão” ou “Importar”.</li>
          : sorted.map(card => (
            <li key={card.id}>
              {editing === card.id ? (
                <div className="rf-cell"><CardEditor initial={card} submitLabel="Salvar" onCancel={() => setEditing(null)} onSubmit={d => { actions.updateCard(card, d); setEditing(null); }} /></div>
              ) : (
                <div className="rf-cell rf-flash-row">
                  <span className="rf-cell-stack">
                    <span className="rf-cell-title">{card.front}</span>
                    <span className="rf-note-text">{card.back}</span>
                  </span>
                  <span className="rf-flash-due" data-state={!card.memory ? 'new' : card.memory.dueAt <= today ? 'due' : 'later'}>{dueLabel(card, today)}</span>
                  <button type="button" className="rf-icon-btn" aria-label={`Editar cartão ${card.front}`} onClick={() => setEditing(card.id)}><Icon name="edit" size={16} /></button>
                  <button type="button" className="rf-icon-btn" aria-label={`Excluir cartão ${card.front}`} onClick={() => void actions.deleteCard(card)}><Icon name="trash" size={16} /></button>
                </div>
              )}
            </li>
          ))}
      </InsetGroup>
    </div>
  );
}

/* ── Study session ─────────────────────────────────────────────────────── */

const RATINGS: ReviewRating[] = [1, 2, 3, 4];

export function FlashStudyPage() {
  const { deckId } = useParams();
  const allCards = useCollection('cards');
  const decks = useCollection('decks');
  const today = useToday();
  const actions = useFlashcardActions();
  const study = useStudyActions();
  const toast = useToast();
  const [queue, setQueue] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<ReviewRating[]>([]);
  const [startedAt] = useState(() => Date.now());
  const [shownAt, setShownAt] = useState(() => Date.now());
  const [logged, setLogged] = useState(false);

  const cards = allCards?.filter(c => !deckId || c.deckId === deckId);
  // The queue is fixed when the session starts; ratings change the cards but not what is left to see.
  if (cards && queue === null) setQueue(studyQueue(cards, today).map(c => c.id));

  const currentId = queue?.[index];
  const current = currentId ? allCards?.find(c => c.id === currentId) : undefined;
  const finished = queue !== null && index >= queue.length;
  const deck = deckId ? decks?.find(d => d.id === deckId) : undefined;
  const back = deckId ? `/flashcards/${deckId}` : '/flashcards';

  const rate = async (rating: ReviewRating) => {
    if (!current || !flipped) return;
    const card = current;
    setResults(r => [...r, rating]);
    // "De novo" shows the card once more at the end of this session.
    if (rating === 1 && queue && queue.filter(id => id === card.id).length < 2) setQueue([...queue, card.id]);
    setIndex(i => i + 1);
    setFlipped(false);
    setShownAt(Date.now());
    await actions.rate(card, rating, (Date.now() - shownAt) / 1000);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped(true); }
      const n = Number(e.key);
      if (n >= 1 && n <= 4) void rate(n as ReviewRating);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Log the time once, as a "flashcards" study session: at the end, or when leaving halfway.
  const logTime = () => {
    if (pending.current.logged || pending.current.answered === 0) return;
    pending.current.logged = true;
    const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    study.logSession({ kind: 'flashcards', minutes, deckId, subjectId: deck?.subjectId });
    toast({ message: `${minutes} min de flashcards registrados.` });
  };
  const pending = useRef({ logged: false, answered: 0, log: logTime });
  pending.current.answered = results.length;
  pending.current.log = logTime;
  useEffect(() => {
    if (finished && !logged && results.length > 0) { setLogged(true); pending.current.log(); }
  }, [finished, logged, results.length]);
  useEffect(() => () => pending.current.log(), []);

  if (!allCards || queue === null) return <div className="rf-page"><Skeleton lines={5} /></div>;

  const title = deck ? deck.title : 'Todos os baralhos';
  const total = queue.length;

  if (finished || total === 0) {
    const remembered = results.filter(r => r >= 3).length;
    return (
      <div className="rf-page rf-flash-page">
        <LargeTitle title={title} eyebrow="Flashcards" />
        <section className="rf-card rf-flash-done">
          <span className="rf-flash-done-icon"><Icon name="check" size={28} /></span>
          <h2>{total === 0 ? 'Nada para hoje' : 'Sessão concluída'}</h2>
          {results.length > 0 && (
            <p className="rf-num">{plural(results.length, 'resposta', 'respostas')} · {Math.round((remembered / results.length) * 100)}% lembrados</p>
          )}
          <div className="rf-flash-done-actions">
            <Link to={back} className="rf-btn rf-btn-primary" viewTransition>Voltar</Link>
            <Link to="/hoje" className="rf-btn rf-btn-secondary" viewTransition>Ir para Hoje</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="rf-page rf-flash-page">
      <Link to={back} className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Sair</Link>
      <LargeTitle title={title} eyebrow={`Cartão ${Math.min(index + 1, total)} de ${total}`} />
      <div className="rf-flash-progress" role="progressbar" aria-label="Progresso da sessão" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
        <span style={{ inlineSize: `${(index / total) * 100}%` }} />
      </div>

      {current && (
        <button
          type="button" className="rf-flash-card" data-flipped={flipped || undefined} key={`${current.id}-${index}`}
          aria-expanded={flipped} onClick={() => setFlipped(true)}
        >
          <span className="rf-flash-face rf-flash-front" aria-hidden={flipped}>
            <small>{current.memory ? 'Revisão' : 'Novo'}</small>
            <span className="rf-flash-text">{current.front}</span>
          </span>
          <span className="rf-flash-face rf-flash-back" aria-hidden={!flipped}>
            <small>Resposta</small>
            <span className="rf-flash-text rf-flash-q">{current.front}</span>
            <span className="rf-flash-text">{current.back}</span>
          </span>
        </button>
      )}

      {flipped ? (
        <fieldset className="rf-flash-rate" aria-label="Como foi?">
          {RATINGS.map(r => (
            <button key={r} type="button" data-rating={r} onClick={() => void rate(r)}>
              <strong>{RATING_LABELS[r]}</strong><kbd>{r}</kbd>
            </button>
          ))}
        </fieldset>
      ) : (
        <Button variant="primary" className="rf-flash-show" onClick={() => setFlipped(true)}>Mostrar resposta <kbd>Espaço</kbd></Button>
      )}
    </div>
  );
}
