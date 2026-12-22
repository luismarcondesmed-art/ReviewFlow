import { type FormEvent, useState } from 'react';
import { useFlashcardActions } from './data/flashcards';
import { useRepository } from './data/RepositoryProvider';
import { useCollection } from './data/useCollection';
import type { CardPrefill } from './overlayContext';
import { Button, Sheet, Skeleton } from './ui/components';
import { useToast } from './ui/toast';

// "Criar flashcard" from a topic, a lesson or an error note. The card goes to the topic's own deck, which
// is created with the first card, or to any other deck.

const NEW = '__new__';

function CardForm({ prefill, onClose }: { prefill: CardPrefill; onClose: () => void }) {
  const { repo } = useRepository();
  const toast = useToast();
  const actions = useFlashcardActions();
  const decks = useCollection('decks');
  const topic = useCollection('topics')?.find(t => t.id === prefill.topicId);
  const subject = useCollection('subjects')?.find(s => s.id === (prefill.subjectId ?? topic?.subjectId));
  const [front, setFront] = useState(prefill.front ?? '');
  const [back, setBack] = useState(prefill.back ?? '');
  const [picked, setPicked] = useState<string | null>(null);
  if (!decks) return <Skeleton lines={3} />;

  const own = decks.find(d => prefill.topicId && d.topicId === prefill.topicId);
  const newTitle = topic?.title ?? subject?.name ?? 'Meus flashcards';
  const deckId = picked ?? own?.id ?? NEW;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    const created = deckId === NEW;
    const target = created ? actions.createDeck(newTitle, subject?.id, topic?.id) : deckId;
    const [card] = actions.addCards(target, [{ front, back }]);
    toast({
      message: `Flashcard salvo em “${created ? newTitle : decks?.find(d => d.id === target)?.title}”`,
      undo: () => { repo.remove('cards', [card.id]); if (created) repo.remove('decks', [target]); },
    });
    onClose();
  }

  return (
    <form className="rf-section" onSubmit={save}>
      <div className="rf-field"><label htmlFor="card-front">Frente</label><textarea id="card-front" rows={2} value={front} onChange={e => setFront(e.target.value)} placeholder="Pergunta" /></div>
      <div className="rf-field"><label htmlFor="card-back">Verso</label><textarea id="card-back" rows={3} value={back} onChange={e => setBack(e.target.value)} placeholder="Resposta" /></div>
      <div className="rf-field">
        <label htmlFor="card-deck">Baralho</label>
        <select id="card-deck" className="rf-input" value={deckId} onChange={e => setPicked(e.target.value)}>
          {!own && <option value={NEW}>Novo: {newTitle}</option>}
          {[...decks].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')).map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
        </select>
      </div>
      <Button type="submit" variant="primary" icon="check" disabled={!front.trim() || !back.trim()}>Salvar flashcard</Button>
    </form>
  );
}

export function CardSheet({ prefill, onClose }: { prefill: CardPrefill | null; onClose: () => void }) {
  return (
    <Sheet open={prefill !== null} title="Criar flashcard" onClose={onClose}>
      {prefill && <CardForm key={JSON.stringify(prefill)} prefill={prefill} onClose={onClose} />}
    </Sheet>
  );
}
