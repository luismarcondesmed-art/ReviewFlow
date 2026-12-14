import type { SchedulePriority } from '../schedule/format';
import { slug } from '../schedule/format';

// Offline reader for the "conteúdo programático" of a Brazilian exam notice (edital). Editais follow a
// few habits: a discipline heading in capitals (often followed by ":" and sometimes "(10 questões)"),
// then topics numbered "1.", "1.1", "2 -" or separated by ";" and full stops. The reader turns that into
// a discipline → topic tree that the student checks and edits before any plan is made.

export interface EditalTopic {
  id: string;
  title: string;
  /** Parent item when the edital nests topics ("2. Morfologia" → "2.1 Substantivo"). */
  group?: string;
  priority: SchedulePriority;
}

export interface EditalSubject {
  id: string;
  name: string;
  /** Number of questions or weight in the exam, when the edital says so. */
  questions?: number;
  priority: SchedulePriority;
  topics: EditalTopic[];
}

export const GENERAL_SUBJECT = 'Conteúdo geral';
const MAX_TOPIC = 200;

const letters = (s: string) => s.replace(/[^\p{L}]/gu, '');
const isUpper = (s: string) => {
  const l = letters(s);
  return l.length >= 3 && l === l.toLocaleUpperCase('pt-BR') && l !== l.toLocaleLowerCase('pt-BR');
};

/** Question counts are written in lower case even inside capitalised headings. */
const COUNT = /\(?\s*(\d{1,3})\s*(?:quest(?:ões|oes|ão|ao)|itens)\s*\)?|\(?\s*peso\s*(\d{1,2})\s*\)?/i;
const headingLike = (s: string) => isUpper(s.replace(COUNT, ' '));

const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s\-–—•·:;,.]+|[\s\-–—•·:;,]+$/g, '').replace(/\.$/, '').trim();

/** "LÍNGUA PORTUGUESA (10 questões)" → name and question count. */
function readHeading(raw: string): { name: string; questions?: number } {
  let text = raw;
  let questions: number | undefined;
  const count = text.match(COUNT);
  if (count) {
    questions = Number(count[1] ?? count[2]);
    text = text.replace(count[0], ' ');
  }
  const name = tidy(text.replace(/^(?:disciplina|matéria|materia|conhecimentos?)\s*[:–-]\s*/i, (m) => (isUpper(m) ? m : '')));
  return { name: titleCase(name), ...(questions ? { questions } : {}) };
}

/** Capitalised headings read better as "Língua Portuguesa"; short connectors stay lower case. */
function titleCase(s: string) {
  if (!isUpper(s)) return s;
  const small = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'à', 'ao', 'na', 'no', 'para', 'com']);
  return s.toLocaleLowerCase('pt-BR').split(' ')
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1)))
    .join(' ')
    .replace(/\b(Sus|Esf|Aps|Ubs|Ii|Iii|Iv)\b/g, m => m.toUpperCase());
}

/** A line is a heading when it is short and in capitals, or ends with ":" without numbering. */
function headingOf(line: string): { heading: string; rest: string } | undefined {
  const colon = line.indexOf(':');
  if (colon > 2 && colon < 120) {
    const head = line.slice(0, colon);
    if (headingLike(head) && !/^\s*\d/.test(head)) return { heading: head, rest: line.slice(colon + 1) };
  }
  const plain = line.trim();
  if (plain.length <= 100 && headingLike(plain) && !/[;]/.test(plain) && !/^\d+(?:\.\d+)*[.)\s-]/.test(plain)) return { heading: plain, rest: '' };
  if (/:$/.test(plain) && plain.length <= 80 && !/^\d/.test(plain)) return { heading: plain.slice(0, -1), rest: '' };
  return undefined;
}

interface Item { number?: string; text: string }

/** Splits a discipline's content into items, by numbering when present, otherwise by ";" and sentences. */
function splitItems(content: string): Item[] {
  const text = content.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  // "1. Texto", "1.1 Texto", "2 - Texto", "3) Texto": a number at the start or after a space/punctuation,
  // followed by a capital letter or an opening quote.
  const numbered = /(?:^|[\s;.])(\d{1,2}(?:\.\d{1,2}){0,3})\s*(?:[.)–-]\s*)?(?=["“'(]?[\p{Lu}])/gu;
  const marks = [...text.matchAll(numbered)];
  if (marks.length >= 2) {
    const items: Item[] = [];
    const lead = text.slice(0, marks[0].index ?? 0);
    if (tidy(lead)) items.push(...bySeparators(lead));
    marks.forEach((m, i) => {
      const start = (m.index ?? 0) + m[0].length;
      const end = i + 1 < marks.length ? (marks[i + 1].index ?? text.length) : text.length;
      items.push({ number: m[1], text: text.slice(start, end) });
    });
    return items;
  }
  return bySeparators(text);
}

function bySeparators(text: string): Item[] {
  return text.split(/;|\.\s+(?=[\p{Lu}])|\s[•·]\s/u).map(t => ({ text: t }));
}

/** Leaves become topics; an item with children becomes their group. */
function itemsToTopics(items: Item[], subjectId: string): EditalTopic[] {
  const topics: EditalTopic[] = [];
  const parents = new Set(items.filter(i => i.number).map(i => i.number?.split('.').slice(0, -1).join('.')).filter(Boolean));
  const titleOf = new Map(items.filter(i => i.number).map(i => [i.number, tidy(i.text)]));
  const used = new Set<string>();
  for (const item of items) {
    const title = tidy(item.text);
    if (letters(title).length < 3) continue;
    if (item.number && parents.has(item.number)) continue;
    const parentNumber = item.number?.split('.').slice(0, -1).join('.');
    const group = parentNumber ? titleOf.get(parentNumber) : undefined;
    let id = slug(subjectId, title).slice(0, 60).replace(/-+$/, '');
    for (let n = 2; used.has(id); n++) id = `${slug(subjectId, title).slice(0, 56).replace(/-+$/, '')}-${n}`;
    used.add(id);
    topics.push({ id, title: title.length > MAX_TOPIC ? `${title.slice(0, MAX_TOPIC - 1)}…` : title, ...(group ? { group } : {}), priority: 'medium' });
  }
  return topics;
}

/** Disciplines with a larger share of the exam are marked more important; the student can change it. */
export function priorityFromQuestions(subjects: EditalSubject[]): EditalSubject[] {
  const counted = subjects.filter(s => s.questions);
  if (counted.length < 2) return subjects;
  const avg = counted.reduce((sum, s) => sum + (s.questions ?? 0), 0) / counted.length;
  return subjects.map(s => {
    if (!s.questions) return s;
    const priority: SchedulePriority = s.questions >= avg * 1.5 ? 'high' : s.questions <= avg * 0.5 ? 'low' : 'medium';
    return { ...s, priority, topics: s.topics.map(t => ({ ...t, priority })) };
  });
}

export function parseEdital(text: string): EditalSubject[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
  const sections: { heading?: string; content: string[] }[] = [];
  let current: { heading?: string; content: string[] } = { content: [] };
  for (const line of lines) {
    const head = headingOf(line);
    if (head) {
      if (current.heading || current.content.length) sections.push(current);
      current = { heading: head.heading, content: head.rest.trim() ? [head.rest] : [] };
    } else {
      current.content.push(line);
    }
  }
  if (current.heading || current.content.length) sections.push(current);

  const byId = new Map<string, EditalSubject>();
  for (const section of sections) {
    const { name, questions } = section.heading ? readHeading(section.heading) : { name: GENERAL_SUBJECT, questions: undefined };
    if (!name) continue;
    const id = slug(name).slice(0, 40).replace(/-+$/, '');
    const topics = itemsToTopics(splitItems(section.content.join(' ')), id);
    const existing = byId.get(id);
    if (existing) {
      existing.topics.push(...topics.filter(t => !existing.topics.some(e => e.id === t.id)));
      continue;
    }
    // A heading with no content of its own is usually a title above the real disciplines.
    if (topics.length === 0) continue;
    byId.set(id, { id, name, ...(questions ? { questions } : {}), priority: 'medium', topics });
  }
  return priorityFromQuestions([...byId.values()]);
}
