// Local question bank for practice ("Treino"). Questions are matched to a topic by its title and
// discipline; the result of a practice block feeds the same review flow as any other question block.

export type Letter = 'A' | 'B' | 'C' | 'D' | 'E';

export interface BankQuestion {
  id: string;
  area: BankArea;
  subtopic?: string;
  statement: string;
  options: { letter: Letter; text: string }[];
  answer: Letter;
  explanation: string;
  /** How the exam board tends to ask this. */
  tip: string;
}

export type BankArea = 'portugues' | 'matematica' | 'sus_legislacao' | 'medicina_aps' | 'saude_crianca' | 'saude_mulher' | 'oftalmo_orl' | 'vigilancia';

export const AREA_LABELS: Record<BankArea, string> = {
  portugues: 'Língua Portuguesa',
  matematica: 'Matemática e raciocínio lógico',
  sus_legislacao: 'SUS e legislação',
  medicina_aps: 'Clínica na Atenção Primária',
  saude_crianca: 'Saúde da criança',
  saude_mulher: 'Saúde da mulher',
  oftalmo_orl: 'Oftalmologia e otorrino',
  vigilancia: 'Vigilância em saúde',
};

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Keyword routing carried over from the 2.0 FAFIPA trainer, checked in this order.
const ROUTES: [BankArea, string[]][] = [
  ['portugues', ['portugu', 'texto', 'crase', 'sintaxe', 'concordancia', 'regencia', 'ortografia', 'morfologia', 'semantica', 'verbo', 'coesao', 'interpretacao', 'genero', 'acentuacao', 'pontuacao', 'pronome', 'oracao', 'fonologia', 'discurso']],
  ['matematica', ['matem', 'racioc', 'porcentagem', 'probabilidade', 'juros', 'proporc', 'regra de tres', 'logica']],
  ['saude_crianca', ['crianca', 'pediat', 'puericult', 'exantem', 'vacina', 'aleitamento', 'neonat']],
  ['saude_mulher', ['mulher', 'gesta', 'parto', 'pre-natal', 'pre natal', 'colo', 'gineco', 'mama', 'climater']],
  ['oftalmo_orl', ['oftalmo', 'orl', 'olho', 'otite', 'epistaxe', 'sinusite', 'conjuntiv']],
  ['vigilancia', ['vigil', 'sinan', 'notifica', 'penha', 'eca', 'idoso', 'epidemiolog']],
  ['sus_legislacao', ['sus', 'lei', '8.080', '8080', 'improbidade', 'constitui', 'legisla', 'conselho', 'atencao basica', 'pnab', 'saude da familia']],
];

/** The bank area for a topic, or undefined when nothing in its title or discipline matches. */
export function areaFor(title: string, subject = ''): BankArea | undefined {
  const text = fold(`${title} ${subject}`);
  for (const [area, words] of ROUTES) if (words.some(w => text.includes(w))) return area;
  return /medic|clinic|saude|doenca|diabet|hipertens|infec/.test(text) ? 'medicina_aps' : undefined;
}

const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 3);

/**
 * Up to `count` questions for a topic: same area, those whose subtopic shares words with the title
 * first, then questions not answered recently. Deterministic for a given `seed` (tests).
 */
export function pickQuestions(bank: BankQuestion[], area: BankArea, title: string, count: number, recent: Set<string> = new Set(), seed = Math.random()) {
  const key = new Set(words(title));
  const scored = bank.filter(q => q.area === area).map((q, i) => {
    const overlap = words(`${q.subtopic ?? ''} ${q.statement.slice(0, 160)}`).filter(w => key.has(w)).length;
    const jitter = ((Math.sin((i + 1) * 9301 + seed * 49297) + 1) / 2) % 1;
    return { q, score: overlap * 10 - (recent.has(q.id) ? 20 : 0) + jitter };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, count).map(s => s.q);
}

export const loadFafipaQuestions = () => import('./fafipa').then(m => m.FAFIPA_QUESTIONS);

export function countByArea(bank: BankQuestion[]) {
  const counts = new Map<BankArea, number>();
  for (const q of bank) counts.set(q.area, (counts.get(q.area) ?? 0) + 1);
  return counts;
}
