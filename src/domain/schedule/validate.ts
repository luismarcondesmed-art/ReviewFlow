import {
  PRIORITIES, SAFE_ID, SCHEDULE_FORMAT, SCHEDULE_VERSION, TRACKS, slug,
  type ScheduleBlock, type ScheduleExtra, type ScheduleLesson, type SchedulePriority, type ScheduleTrack, type StudySchedule,
} from './format';

// Parses untrusted schedule JSON (user files, AI output) into a normalised StudySchedule.
// Errors are collected with a readable path so the import screen can list every problem at once.

export type ScheduleIssue = { path: string; message: string };
export type ScheduleParseResult =
  | { ok: true; schedule: StudySchedule; warnings: ScheduleIssue[] }
  | { ok: false; errors: ScheduleIssue[]; warnings: ScheduleIssue[] };

export const SCHEDULE_LIMITS = { blocks: 500, lessons: 5000, text: 300, longText: 4000, tags: 20 } as const;

const PRIORITY_ALIASES: Record<string, SchedulePriority> = {
  essential: 'essential', essencial: 'essential', 'muito alta': 'essential', maxima: 'essential', 'máxima': 'essential', critica: 'essential', 'crítica': 'essential',
  high: 'high', alta: 'high',
  medium: 'medium', media: 'medium', 'média': 'medium', normal: 'medium',
  low: 'low', baixa: 'low',
  optional: 'optional', opcional: 'optional', extra: 'optional',
};

const TRACK_ALIASES: Record<string, ScheduleTrack> = {
  concurso: 'concurso', concursos: 'concurso', 'residência': 'residencia', residencia: 'residencia',
  graduacao: 'graduacao', 'graduação': 'graduacao', faculdade: 'graduacao', universidade: 'graduacao',
  vestibular: 'vestibular', enem: 'vestibular', idiomas: 'idiomas', idioma: 'idiomas', outro: 'outro',
};

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

class Reader {
  errors: ScheduleIssue[] = [];
  warnings: ScheduleIssue[] = [];
  error(path: string, message: string) { this.errors.push({ path, message }); }
  warn(path: string, message: string) { this.warnings.push({ path, message }); }

  text(obj: Record<string, unknown>, key: string, path: string, opts: { required?: boolean; max?: number } = {}): string | undefined {
    const value = obj[key];
    if (value === undefined || value === null || value === '') {
      if (opts.required) this.error(`${path}.${key}`, 'campo obrigatório.');
      return undefined;
    }
    if (typeof value === 'number') return String(value);
    if (typeof value !== 'string') { this.error(`${path}.${key}`, 'precisa ser um texto.'); return undefined; }
    const trimmed = value.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      if (opts.required) this.error(`${path}.${key}`, 'campo obrigatório.');
      return undefined;
    }
    const max = opts.max ?? SCHEDULE_LIMITS.text;
    if (trimmed.length > max) { this.warn(`${path}.${key}`, `texto cortado em ${max} caracteres.`); return trimmed.slice(0, max); }
    return trimmed;
  }

  longText(obj: Record<string, unknown>, key: string, path: string) {
    const value = obj[key];
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value !== 'string') { this.error(`${path}.${key}`, 'precisa ser um texto.'); return undefined; }
    const trimmed = value.trim();
    if (trimmed.length > SCHEDULE_LIMITS.longText) { this.warn(`${path}.${key}`, `texto cortado em ${SCHEDULE_LIMITS.longText} caracteres.`); return trimmed.slice(0, SCHEDULE_LIMITS.longText); }
    return trimmed || undefined;
  }

  date(obj: Record<string, unknown>, key: string, path: string) {
    const value = obj[key];
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value !== 'string' || !validDate(value)) { this.error(`${path}.${key}`, 'data inválida; use AAAA-MM-DD, por exemplo 2027-03-15.'); return undefined; }
    return value;
  }

  integer(obj: Record<string, unknown>, key: string, path: string, min: number, max: number) {
    const value = obj[key];
    if (value === undefined || value === null || value === '') return undefined;
    const n = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) { this.error(`${path}.${key}`, `precisa ser um número inteiro entre ${min} e ${max}.`); return undefined; }
    return n;
  }

  priority(obj: Record<string, unknown>, path: string) {
    const value = obj.priority;
    if (value === undefined || value === null || value === '') return undefined;
    const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
    const priority = PRIORITY_ALIASES[key];
    if (!priority) this.warn(`${path}.priority`, `prioridade "${String(value)}" desconhecida; use ${PRIORITIES.join(', ')}. Campo ignorado.`);
    return priority;
  }

  tags(obj: Record<string, unknown>, path: string) {
    const value = obj.tags;
    if (value === undefined || value === null) return undefined;
    if (!Array.isArray(value)) { this.error(`${path}.tags`, 'precisa ser uma lista de textos.'); return undefined; }
    const tags = [...new Set(value.filter((t): t is string => typeof t === 'string').map(t => t.trim()).filter(Boolean))];
    if (tags.length !== value.length) this.warn(`${path}.tags`, 'itens vazios, repetidos ou que não são texto foram ignorados.');
    if (tags.length > SCHEDULE_LIMITS.tags) this.warn(`${path}.tags`, `mantidas as ${SCHEDULE_LIMITS.tags} primeiras etiquetas.`);
    return tags.length ? tags.slice(0, SCHEDULE_LIMITS.tags) : undefined;
  }

  /** Explicit ids are kept when safe; anything else (slashes, spaces, too long) becomes a slug, with a warning. */
  id(obj: Record<string, unknown>, path: string, fallback: () => string) {
    const raw = this.text(obj, 'id', path, { max: 300 });
    if (!raw) return fallback();
    if (SAFE_ID.test(raw)) return raw;
    const fixed = slug(raw);
    this.warn(`${path}.id`, `id "${raw}" ajustado para "${fixed}" (use só letras, números, - _ e ., até 80 caracteres).`);
    return fixed;
  }

  link(obj: Record<string, unknown>, path: string) {
    const value = this.text(obj, 'link', path, { max: 2000 });
    if (!value) return undefined;
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
    } catch { /* reported below */ }
    this.warn(`${path}.link`, 'link ignorado: use um endereço que comece com https://.');
    return undefined;
  }

  extra(obj: Record<string, unknown>, path: string): ScheduleExtra | undefined {
    const value = obj.extra;
    if (value === undefined || value === null) return undefined;
    if (!isObject(value)) { this.error(`${path}.extra`, 'precisa ser um objeto de pares chave/valor.'); return undefined; }
    const entries = Object.entries(value).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v));
    if (entries.length !== Object.keys(value).length) this.warn(`${path}.extra`, 'valores que não são texto, número ou booleano foram ignorados.');
    return entries.length ? Object.fromEntries(entries) as ScheduleExtra : undefined;
  }
}

function strip<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

export function parseSchedule(input: unknown): ScheduleParseResult {
  const r = new Reader();
  let data = input;
  if (typeof data === 'string') {
    try { data = JSON.parse(data.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); }
    catch { return { ok: false, errors: [{ path: '$', message: 'o conteúdo não é um JSON válido. Copie apenas o bloco JSON gerado.' }], warnings: [] }; }
  }
  if (!isObject(data)) return { ok: false, errors: [{ path: '$', message: 'o cronograma precisa ser um objeto JSON.' }], warnings: [] };

  if (data.format !== undefined && data.format !== SCHEDULE_FORMAT) r.error('$.format', `formato desconhecido; esperado "${SCHEDULE_FORMAT}".`);
  if (data.version !== undefined && data.version !== SCHEDULE_VERSION) r.error('$.version', `versão ${String(data.version)} não suportada; esta versão do app lê a versão ${SCHEDULE_VERSION}.`);
  if (data.format === undefined || data.version === undefined) r.warn('$', `faltou "format"/"version"; tratado como ${SCHEDULE_FORMAT} v${SCHEDULE_VERSION}.`);

  const title = r.text(data, 'title', '$', { required: true });
  const trackRaw = r.text(data, 'track', '$');
  const track = trackRaw ? TRACK_ALIASES[trackRaw.toLowerCase()] : undefined;
  if (trackRaw && !track) r.warn('$.track', `trilha "${trackRaw}" desconhecida; use ${TRACKS.join(', ')}. Campo ignorado.`);

  const blocks: ScheduleBlock[] = [];
  const blockIds = new Set<string>();
  const lessonIds = new Map<string, string>();
  let lessonCount = 0;

  if (!Array.isArray(data.blocks) || data.blocks.length === 0) r.error('$.blocks', 'informe ao menos um bloco (semana, módulo ou unidade) com aulas.');
  else if (data.blocks.length > SCHEDULE_LIMITS.blocks) r.error('$.blocks', `no máximo ${SCHEDULE_LIMITS.blocks} blocos.`);
  else data.blocks.forEach((rawBlock, b) => {
    const bp = `$.blocks[${b}]`;
    if (!isObject(rawBlock)) { r.error(bp, 'cada bloco precisa ser um objeto.'); return; }
    const blockTitle = r.text(rawBlock, 'title', bp, { required: true });
    const week = r.integer(rawBlock, 'week', bp, 0, 520);
    let blockId = r.id(rawBlock, bp, () => slug(blockTitle ?? `bloco-${b + 1}`));
    if (blockIds.has(blockId)) { const unique = `${blockId}-${b + 1}`; r.warn(`${bp}.id`, `id repetido "${blockId}"; usado "${unique}".`); blockId = unique; }
    blockIds.add(blockId);
    const startDate = r.date(rawBlock, 'startDate', bp);
    const endDate = r.date(rawBlock, 'endDate', bp);
    if (startDate && endDate && endDate < startDate) r.error(`${bp}.endDate`, 'termina antes de começar.');

    const lessons: ScheduleLesson[] = [];
    if (!Array.isArray(rawBlock.lessons) || rawBlock.lessons.length === 0) r.error(`${bp}.lessons`, 'o bloco precisa de ao menos uma aula.');
    else rawBlock.lessons.forEach((rawLesson, l) => {
      const lp = `${bp}.lessons[${l}]`;
      if (!isObject(rawLesson)) { r.error(lp, 'cada aula precisa ser um objeto.'); return; }
      lessonCount++;
      const lessonTitle = r.text(rawLesson, 'title', lp, { required: true });
      const subject = r.text(rawLesson, 'subject', lp) ?? r.text(rawLesson, 'area', lp);
      if (!subject) r.error(`${lp}.subject`, 'informe a disciplina da aula.');
      const teacher = r.text(rawLesson, 'teacher', lp);
      let id = r.id(rawLesson, lp, () => slug(blockId, subject, lessonTitle, teacher));
      const firstPath = lessonIds.get(id);
      if (firstPath) {
        if (rawLesson.id) r.error(`${lp}.id`, `id "${id}" já usado em ${firstPath}; cada aula precisa de um id único.`);
        else id = `${id}-${l + 1}`;
      }
      lessonIds.set(id, lp);
      lessons.push(strip({
        id, title: lessonTitle ?? '', subject: subject ?? '',
        area: r.text(rawLesson, 'area', lp), teacher,
        date: r.date(rawLesson, 'date', lp),
        durationMinutes: r.integer(rawLesson, 'durationMinutes', lp, 1, 1440),
        priority: r.priority(rawLesson, lp),
        tags: r.tags(rawLesson, lp),
        notes: r.longText(rawLesson, 'notes', lp),
        link: r.link(rawLesson, lp),
        extra: r.extra(rawLesson, lp),
      }));
    });
    blocks.push(strip({ id: blockId, title: blockTitle ?? '', week, startDate, endDate, lessons }));
  });
  if (lessonCount > SCHEDULE_LIMITS.lessons) r.error('$.blocks', `no máximo ${SCHEDULE_LIMITS.lessons} aulas; este cronograma tem ${lessonCount}.`);

  const startDate = r.date(data, 'startDate', '$');
  const endDate = r.date(data, 'endDate', '$');
  if (startDate && endDate && endDate < startDate) r.error('$.endDate', 'termina antes de começar.');

  if (r.errors.length || !title) return { ok: false, errors: r.errors, warnings: r.warnings };
  const schedule: StudySchedule = strip({
    format: SCHEDULE_FORMAT, version: SCHEDULE_VERSION,
    id: r.id(data, '$', () => slug(title)),
    title,
    description: r.longText(data, 'description', '$'),
    source: r.text(data, 'source', '$'),
    track,
    startDate, endDate,
    examDate: r.date(data, 'examDate', '$'),
    blocks,
    extra: r.extra(data, '$'),
  });
  return { ok: true, schedule, warnings: r.warnings };
}

/** Human-readable list for the import screen. */
export function formatScheduleIssues(issues: ScheduleIssue[], limit = 12) {
  const shown = issues.slice(0, limit).map(i => `${i.path.replace(/^\$\.?/, '') || 'cronograma'}: ${i.message}`);
  if (issues.length > limit) shown.push(`…e mais ${issues.length - limit}.`);
  return shown;
}
