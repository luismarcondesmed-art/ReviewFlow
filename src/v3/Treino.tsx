import { useEffect, useState } from 'react';
import { AREA_LABELS, type BankArea, type BankQuestion, type Letter, loadFafipaQuestions, pickQuestions } from './data/questions/bank';
import { Button, Sheet, Skeleton } from './ui/components';
import { Icon } from './ui/Icon';

// Practice block from the local question bank: answer one question at a time, see the explanation and
// the exam board's habit, then send the score to "Registrar estudo" so it becomes an FSRS-7 review.

export interface TreinoTarget {
  title: string;
  area: BankArea;
  topicId?: string;
  subjectId?: string;
}

const PER_BLOCK = 5;
const RECENT_KEY = 'reviewflow3_treino_recent';

function recentIds(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[]); } catch { return new Set(); }
}
function remember(ids: string[]) {
  try {
    const next = [...ids, ...recentIds()].filter((id, i, all) => all.indexOf(id) === i).slice(0, 80);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* private mode: practice still works */ }
}

function Practice({ target, onClose, onLog, onAgain }: { target: TreinoTarget; onClose: () => void; onLog: (score: { correct: number; total: number }) => void; onAgain: () => void }) {
  const [questions, setQuestions] = useState<BankQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<Letter | null>(null);
  const [answered, setAnswered] = useState(false);
  const [hits, setHits] = useState(0);

  useEffect(() => {
    let alive = true;
    void loadFafipaQuestions().then(bank => {
      if (alive) setQuestions(pickQuestions(bank, target.area, target.title, PER_BLOCK, recentIds()));
    });
    return () => { alive = false; };
  }, [target.area, target.title]);

  if (!questions) return <Skeleton lines={4} />;
  if (questions.length === 0) return <p className="rf-muted">Ainda não há questões desta área no banco.</p>;

  const done = index >= questions.length;
  if (done) {
    const total = questions.length;
    return (
      <div className="rf-treino-end">
        <p className="rf-treino-score"><strong className="rf-num">{hits}</strong> de <span className="rf-num">{total}</span></p>
        <p className="rf-muted">{hits === total ? 'Gabaritou este bloco.' : `Acerto de ${Math.round((hits / total) * 100)}%. Os erros entram no caderno se você anotar ao registrar.`}</p>
        <div className="rf-detail-actions">
          <Button variant="primary" icon="check" onClick={() => onLog({ correct: hits, total })}>Registrar no FSRS-7</Button>
          <Button icon="undo" onClick={onAgain}>Outro bloco</Button>
        </div>
        <button type="button" className="rf-link-button" onClick={onClose}>Fechar sem registrar</button>
      </div>
    );
  }

  const q = questions[index];
  const answer = () => {
    if (!chosen) return;
    setAnswered(true);
    if (chosen === q.answer) setHits(h => h + 1);
    if (index === questions.length - 1) remember(questions.map(x => x.id));
  };

  return (
    <div className="rf-treino">
      <p className="rf-treino-progress">Questão {index + 1} de {questions.length} · {AREA_LABELS[q.area]}</p>
      {q.subtopic && <p className="rf-muted rf-small">{q.subtopic}</p>}
      <p className="rf-treino-statement">{q.statement}</p>
      <fieldset className="rf-treino-options" disabled={answered}>
        <legend className="rf-sr">Alternativas</legend>
        {q.options.map(o => {
          const state = !answered ? (chosen === o.letter ? 'chosen' : undefined)
            : o.letter === q.answer ? 'right' : chosen === o.letter ? 'wrong' : undefined;
          return (
            <label key={o.letter} className="rf-treino-option" data-state={state}>
              <input type="radio" name={`q-${q.id}`} value={o.letter} checked={chosen === o.letter} onChange={() => setChosen(o.letter)} />
              <span className="rf-treino-letter">{o.letter}</span>
              <span>{o.text}</span>
              {state === 'right' && <Icon name="check" size={16} />}
            </label>
          );
        })}
      </fieldset>
      {answered ? (
        <>
          <div className="rf-pace-note" data-tone={chosen === q.answer ? 'ok' : 'warn'} role="status">
            <p><strong>{chosen === q.answer ? 'Certo.' : `Resposta: ${q.answer}.`}</strong> {q.explanation}</p>
          </div>
          {q.tip && <p className="rf-treino-tip"><strong>Como a banca cobra:</strong> {q.tip}</p>}
          <Button variant="primary" icon="arrowRight" onClick={() => { setIndex(i => i + 1); setChosen(null); setAnswered(false); }}>
            {index === questions.length - 1 ? 'Ver resultado' : 'Próxima'}
          </Button>
        </>
      ) : (
        <Button variant="primary" disabled={!chosen} onClick={answer}>Responder</Button>
      )}
    </div>
  );
}

export function TreinoSheet({ target, onClose, onLog }: { target: TreinoTarget | null; onClose: () => void; onLog: (score: { correct: number; total: number }) => void }) {
  const [round, setRound] = useState(0);
  return (
    <Sheet open={target !== null} title="Treino de questões" onClose={onClose}>
      {target && (
        <>
          <p className="rf-muted rf-small">{target.title} · questões no estilo da FAFIPA, do banco do app</p>
          <Practice key={`${target.area}:${target.title}:${round}`} target={target} onClose={onClose} onLog={onLog} onAgain={() => setRound(r => r + 1)} />
        </>
      )}
    </Sheet>
  );
}
