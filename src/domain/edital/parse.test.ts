import { describe, expect, it } from 'vitest';
import { GENERAL_SUBJECT, parseEdital } from './parse';

describe('parseEdital', () => {
  it('reads capitalised headings with numbered topics on the same line', () => {
    const subjects = parseEdital(`LÍNGUA PORTUGUESA (10 questões): 1. Compreensão e interpretação de textos. 2. Ortografia oficial. 3. Acentuação gráfica.
MATEMÁTICA (5 questões): 1 Números inteiros e racionais; 2 Razão e proporção; 3 Porcentagem.
CONHECIMENTOS ESPECÍFICOS (25 questões): Política Nacional de Atenção Básica; Estratégia Saúde da Família; Hipertensão arterial; Diabetes mellitus.`);
    expect(subjects.map(s => s.name)).toEqual(['Língua Portuguesa', 'Matemática', 'Conhecimentos Específicos']);
    expect(subjects[0].topics.map(t => t.title)).toEqual(['Compreensão e interpretação de textos', 'Ortografia oficial', 'Acentuação gráfica']);
    expect(subjects[1].topics.map(t => t.title)).toEqual(['Números inteiros e racionais', 'Razão e proporção', 'Porcentagem']);
    expect(subjects[2].topics).toHaveLength(4);
    expect(subjects.map(s => s.questions)).toEqual([10, 5, 25]);
    // 25 questions is well above the average (13.3): more important; 5 is well below.
    expect(subjects.map(s => s.priority)).toEqual(['medium', 'low', 'high']);
  });

  it('keeps nested items as topics grouped under their parent', () => {
    const [subject] = parseEdital(`DIREITO CONSTITUCIONAL
1. Princípios fundamentais. 2. Direitos e garantias fundamentais. 2.1 Direitos individuais e coletivos. 2.2 Direitos sociais. 3. Organização do Estado.`);
    expect(subject.topics.map(t => t.title)).toEqual([
      'Princípios fundamentais', 'Direitos individuais e coletivos', 'Direitos sociais', 'Organização do Estado',
    ]);
    expect(subject.topics[1].group).toBe('Direitos e garantias fundamentais');
  });

  it('puts content without a heading under a general subject and ignores empty titles', () => {
    const subjects = parseEdital('Edital nº 1/2026\n\nAnatomia do coração; Fisiologia renal; ; Farmacologia básica.');
    expect(subjects).toHaveLength(1);
    expect(subjects[0].name).toBe(GENERAL_SUBJECT);
    expect(subjects[0].topics.map(t => t.title)).toEqual(['Edital nº 1/2026 Anatomia do coração', 'Fisiologia renal', 'Farmacologia básica']);
  });

  it('gives every topic a unique, safe id', () => {
    const [subject] = parseEdital('BIOLOGIA: Células; Células; Tecidos.');
    const ids = subject.topics.map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9][a-z0-9-]{0,79}$/);
  });
});
