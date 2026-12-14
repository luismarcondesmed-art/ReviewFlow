import type { Card, LocalDate } from './entities';

// Flashcards: plain-text import/export (one card per line, "front<TAB>back" like Anki, or "front ; back")
// and the order a study session follows.

export interface CardDraft { front: string; back: string }

const SEPARATORS = ['\t', ' ; ', ';', ' | ', '|', ' :: '];

/** One card per line. Lines without a separator (or with an empty side) are skipped and counted. */
export function parseCards(text: string): { cards: CardDraft[]; skipped: number } {
  const cards: CardDraft[] = [];
  let skipped = 0;
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const sep = SEPARATORS.find(s => line.includes(s));
    if (!sep) { skipped++; continue; }
    const at = line.indexOf(sep);
    const front = line.slice(0, at).trim();
    const back = line.slice(at + sep.length).trim();
    if (!front || !back) { skipped++; continue; }
    cards.push({ front, back });
  }
  return { cards, skipped };
}

const flat = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();

/** Tab-separated text that parseCards (and Anki) read back. */
export function exportCards(cards: readonly CardDraft[]) {
  return cards.map(c => `${flat(c.front)}\t${flat(c.back)}`).join('\n') + (cards.length ? '\n' : '');
}

export const isNew = (card: Card) => !card.memory;
export const isDue = (card: Card, today: LocalDate) => !!card.memory && card.memory.dueAt <= today;

/** New cards introduced per session, so a big import does not become one endless day. */
export const NEW_PER_SESSION = 20;

/** Due cards first (most overdue first), then new cards in the order they were added. */
export function studyQueue(cards: readonly Card[], today: LocalDate, newLimit = NEW_PER_SESSION): Card[] {
  const due = cards.filter(c => isDue(c, today)).sort((a, b) => (a.memory?.dueAt ?? '').localeCompare(b.memory?.dueAt ?? '') || a.createdAt - b.createdAt);
  const fresh = cards.filter(isNew).sort((a, b) => a.createdAt - b.createdAt).slice(0, newLimit);
  return [...due, ...fresh];
}

export function deckCounts(cards: readonly Card[], today: LocalDate) {
  let due = 0;
  let fresh = 0;
  for (const c of cards) {
    if (isNew(c)) fresh++;
    else if (isDue(c, today)) due++;
  }
  return { total: cards.length, due, fresh, today: due + Math.min(fresh, NEW_PER_SESSION) };
}
