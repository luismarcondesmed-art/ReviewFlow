import { describe, expect, it } from 'vitest';
import { areaFor, type BankQuestion, loadFafipaQuestions, pickQuestions } from './bank';

const q = (id: string, area: BankQuestion['area'], subtopic: string): BankQuestion => ({
  id, area, subtopic, statement: 'Assinale a alternativa correta.', options: [{ letter: 'A', text: 'x' }], answer: 'A', explanation: '', tip: '',
});

describe('areaFor', () => {
  it('routes topics by title and discipline', () => {
    expect(areaFor('Crase diante de pronomes')).toBe('portugues');
    expect(areaFor('Porcentagem e juros simples', 'Matemática Financeira')).toBe('matematica');
    expect(areaFor('Calendário vacinal', 'Pediatria')).toBe('saude_crianca');
    expect(areaFor('Lei 8.080/90 e princípios', 'Legislação do SUS')).toBe('sus_legislacao');
    expect(areaFor('Hipertensão arterial sistêmica', 'Clínica médica')).toBe('medicina_aps');
    expect(areaFor('Direito tributário', 'Direito')).toBeUndefined();
  });
});

describe('pickQuestions', () => {
  const bank = [q('1', 'portugues', 'Crase e regência'), q('2', 'portugues', 'Concordância verbal'), q('3', 'portugues', 'Crase proibida'), q('4', 'matematica', 'Juros')];

  it('keeps to the area and prefers questions about the same subtopic', () => {
    const picked = pickQuestions(bank, 'portugues', 'Casos de crase', 2, new Set(), 0.3).map(x => x.id);
    expect(picked.sort()).toEqual(['1', '3']);
  });

  it('puts recently answered questions last', () => {
    const picked = pickQuestions(bank, 'portugues', 'Casos de crase', 3, new Set(['1', '3']), 0.3).map(x => x.id);
    expect(picked[0]).toBe('2');
  });
});

describe('FAFIPA bank', () => {
  it('has well-formed questions with unique ids and a valid answer', async () => {
    const bank = await loadFafipaQuestions();
    expect(bank.length).toBeGreaterThan(40);
    expect(new Set(bank.map(x => x.id)).size).toBe(bank.length);
    for (const x of bank) {
      expect(x.options.map(o => o.letter)).toContain(x.answer);
      expect(x.statement.length).toBeGreaterThan(10);
    }
  });
});
