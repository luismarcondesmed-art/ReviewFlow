import type { Topic, Simulado, UserConfig, ScheduleProgress } from '../types';
export interface BackupData { topics: Topic[]; simulados?: Simulado[]; config?: UserConfig; scheduleProgress?: ScheduleProgress; dailyNotes?: Record<string, string> }
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function validateBackup(value: unknown): asserts value is BackupData {
  if (!object(value) || !Array.isArray(value.topics)) throw new Error('O arquivo precisa conter uma lista de matérias.');
  const counts = (correct: unknown, total: unknown) => Number.isInteger(total) && Number(total) >= 0 && Number.isInteger(correct) && Number(correct) >= 0 && Number(correct) <= Number(total);
  for (const topic of value.topics) {
    if (!object(topic) || typeof topic.id !== 'string' || typeof topic.title !== 'string' || typeof topic.studyDate !== 'string' || !Array.isArray(topic.reviews)) throw new Error('Uma matéria está incompleta.');
    for (const review of topic.reviews) if (!object(review) || typeof review.date !== 'string' || typeof review.label !== 'string' || !counts(review.correct, review.total)) throw new Error('Há uma revisão com data, descrição ou acertos inválidos.');
  }
  if (value.simulados !== undefined && (!Array.isArray(value.simulados) || !value.simulados.every(exam => object(exam) && typeof exam.id === 'string' && typeof exam.name === 'string' && typeof exam.year === 'string' && typeof exam.dateTaken === 'string' && Number.isFinite(new Date(exam.dateTaken).getTime()) && counts(exam.correctCount, exam.totalQuestions)))) throw new Error('Há um simulado inválido.');
  if (value.config !== undefined && (!object(value.config) || typeof value.config.examDate !== 'string' || typeof value.config.targetAccuracy !== 'number' || value.config.targetAccuracy < 0 || value.config.targetAccuracy > 100)) throw new Error('As configurações são inválidas.');
  if (value.dailyNotes !== undefined && (!object(value.dailyNotes) || !Object.values(value.dailyNotes).every(note => typeof note === 'string'))) throw new Error('As tarefas precisam conter textos válidos.');
  if (value.scheduleProgress !== undefined && (!object(value.scheduleProgress) || !Object.values(value.scheduleProgress).every(done => typeof done === 'boolean'))) throw new Error('O progresso do cronograma é inválido.');
}

export type StudySnapshot = { topics: Topic[]; simulados: Simulado[]; config: UserConfig; scheduleProgress: ScheduleProgress; dailyNotes: Record<string, string> };

export function buildBackup(state: StudySnapshot, now = new Date()) {
  return { version: 2, date: now.toISOString(), ...state };
}

/**
 * Applies a validated backup over the current state. Items missing from the backup are
 * tombstoned instead of dropped, and every item is stamped newer than anything local so
 * the import also wins on other synced devices.
 */
export function applyBackup(current: StudySnapshot, data: BackupData, now = Date.now()) {
  const importedAt = Math.max(now, ...current.topics.map(t => t.updatedAt || 0), ...current.simulados.map(s => s.updatedAt || 0)) + 1;
  const topics = [
    ...data.topics.map(t => ({ ...t, updatedAt: importedAt })),
    ...current.topics.filter(t => !data.topics.some(imported => imported.id === t.id)).map(t => ({ ...t, deleted: true, updatedAt: importedAt })),
  ];
  const simulados = data.simulados ? [
    ...data.simulados.map(s => ({ ...s, updatedAt: importedAt })),
    ...current.simulados.filter(s => !data.simulados!.some(imported => imported.id === s.id)).map(s => ({ ...s, deleted: true, updatedAt: importedAt })),
  ] : current.simulados;
  return {
    topics,
    simulados,
    config: data.config ?? current.config,
    scheduleProgress: data.scheduleProgress ?? current.scheduleProgress,
    dailyNotes: data.dailyNotes ?? current.dailyNotes,
  };
}
