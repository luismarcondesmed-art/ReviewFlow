import { localDate } from '../../domain/dates';
import { type Card, type Deck, defaultProfile, newId, type Review, type ReviewRating } from '../../domain/entities';
import type { CardDraft } from '../../domain/flashcards';
import { useToast } from '../ui/toast';
import { replayMemory } from './memory';
import { useRepository } from './RepositoryProvider';
import { useProfile } from './useProfile';

// Flashcards share the FSRS-7 replay with topics: each rating is a Review (targetKind "card") and the
// card's memory is rebuilt from its reviews, so editing or deleting history never leaves stale state.

const now = () => Date.now();

export function useFlashcardActions() {
  const { repo } = useRepository();
  const toast = useToast();
  const profile = useProfile()?.profile ?? defaultProfile(0);

  return {
    createDeck(title: string, subjectId?: string, topicId?: string) {
      const at = now();
      const deck: Deck = { id: newId(), createdAt: at, updatedAt: at, title: title.trim(), ...(subjectId ? { subjectId } : {}), ...(topicId ? { topicId } : {}) };
      repo.put('decks', [deck]);
      return deck.id;
    },

    updateDeck(deck: Deck, patch: Partial<Pick<Deck, 'title' | 'description' | 'subjectId' | 'topicId'>>) {
      const next = { ...deck, ...patch };
      if (!next.subjectId) delete next.subjectId;
      if (!next.topicId) delete next.topicId;
      if (!next.description) delete next.description;
      repo.put('decks', [next]);
    },

    /** Removes the deck with its cards and their reviews; the toast can put everything back. */
    async deleteDeck(deck: Deck) {
      const cards = await repo.list('cards', { field: 'deckId', equals: deck.id });
      const ids = new Set(cards.map(c => c.id));
      const reviews = (await repo.list('reviews')).filter(r => r.targetKind === 'card' && ids.has(r.targetId));
      repo.remove('reviews', reviews.map(r => r.id));
      repo.remove('cards', [...ids]);
      repo.remove('decks', [deck.id]);
      toast({
        message: `Baralho “${deck.title}” excluído.`,
        undo: () => { repo.put('decks', [deck]); repo.put('cards', cards); repo.put('reviews', reviews); },
      });
    },

    addCards(deckId: string, drafts: CardDraft[]) {
      const at = now();
      const cards: Card[] = drafts.map((d, i) => ({ id: newId(), createdAt: at + i, updatedAt: at + i, deckId, front: d.front.trim(), back: d.back.trim() }));
      if (cards.length) repo.put('cards', cards);
      return cards;
    },

    updateCard(card: Card, draft: CardDraft) {
      repo.put('cards', [{ ...card, front: draft.front.trim(), back: draft.back.trim() }]);
    },

    async deleteCard(card: Card) {
      const reviews = (await repo.list('reviews', { field: 'targetId', equals: card.id })).filter(r => r.targetKind === 'card');
      repo.remove('reviews', reviews.map(r => r.id));
      repo.remove('cards', [card.id]);
      toast({ message: 'Cartão excluído.', undo: () => { repo.put('cards', [card]); repo.put('reviews', reviews); } });
    },

    /** Records one rating and reschedules the card. Returns the new due date. */
    async rate(card: Card, rating: ReviewRating, durationSeconds?: number) {
      const at = now();
      const review: Review = {
        id: newId(), createdAt: at, updatedAt: at, targetKind: 'card', targetId: card.id, at, date: localDate(new Date(at)), rating,
        ...(durationSeconds ? { durationSeconds: Math.round(durationSeconds) } : {}),
      };
      const history = (await repo.list('reviews', { field: 'targetId', equals: card.id })).filter(r => r.targetKind === 'card');
      const memory = replayMemory([...history, review], profile.fsrs, undefined, { date: profile.examDate, key: card.id });
      repo.put('reviews', [review]);
      repo.put('cards', [{ ...card, ...(memory ? { memory } : {}) }]);
      return memory?.dueAt;
    },
  };
}
