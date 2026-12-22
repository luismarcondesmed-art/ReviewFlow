import { type FormEvent, useState } from 'react';
import { type Lesson, newId, type Subject, subjectIdFor } from '../domain/entities';
import { lessonKey } from '../domain/schedule/toEntities';
import { useRepository } from './data/RepositoryProvider';
import { useStudyActions } from './data/study';
import { useCollection } from './data/useCollection';
import { Button } from './ui/components';
import { IMPORTANCE } from './ui/importance';

// Create or edit one lesson of a schedule: the editor behind "Montar do zero", "Adicionar aula" and
// "Editar" in the lesson panel. New subjects and blocks are created on save.

const NEW = '__new__';

export function LessonForm({ scheduleId, lesson, defaultDate, onDone }: { scheduleId: string; lesson?: Lesson; defaultDate?: string; onDone: (saved: Lesson) => void }) {
  const { repo } = useRepository();
  const study = useStudyActions();
  const subjects = useCollection('subjects') ?? [];
  const schedule = useCollection('schedules')?.find(s => s.id === scheduleId);
  const blocks = schedule?.blocks ?? [];
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [subjectId, setSubjectId] = useState(lesson?.subjectId ?? '');
  const [newSubject, setNewSubject] = useState('');
  const [blockId, setBlockId] = useState(lesson?.blockId ?? blocks[blocks.length - 1]?.id ?? NEW);
  const [newBlock, setNewBlock] = useState('');
  const [date, setDate] = useState(lesson?.date ?? defaultDate ?? '');
  const [minutes, setMinutes] = useState(lesson?.durationMinutes ? String(lesson.durationMinutes) : '60');
  const [priority, setPriority] = useState(lesson?.priority ?? 'medium');
  const [link, setLink] = useState(lesson?.link ?? '');
  const [notes, setNotes] = useState(lesson?.notes ?? '');

  const pickedBlock = blockId === NEW || blocks.length === 0 ? NEW : blockId;
  const subjectOk = subjectId === NEW ? newSubject.trim().length > 0 : Boolean(subjectId);
  const canSave = title.trim().length > 0 && subjectOk && (pickedBlock !== NEW || newBlock.trim().length > 0 || blocks.length === 0);

  function save(event: FormEvent) {
    event.preventDefault();
    if (!canSave || !schedule) return;
    const now = Date.now();
    let sid = subjectId;
    if (subjectId === NEW) {
      sid = subjectIdFor(newSubject.trim());
      if (!subjects.some(s => s.id === sid)) {
        const subject: Subject = { id: sid, name: newSubject.trim(), createdAt: now, updatedAt: now };
        repo.put('subjects', [subject]);
      }
    }
    let bid = pickedBlock;
    if (bid === NEW) {
      const name = newBlock.trim() || 'Aulas';
      bid = `b-${newId().slice(0, 8)}`;
      repo.put('schedules', [{ ...schedule, blocks: [...schedule.blocks, { id: bid, title: name }] }]);
    }
    const sourceId = lesson?.sourceId ?? `m-${newId().slice(0, 8)}`;
    const saved: Lesson = {
      ...(lesson ?? { status: 'pending' as const, createdAt: now }),
      id: lesson?.id ?? lessonKey(scheduleId, sourceId), sourceId, scheduleId, blockId: bid,
      // New lessons go last: order only needs to grow.
      order: lesson?.order ?? now,
      title: title.trim(), subjectId: sid, priority,
      ...(date ? { date } : { date: undefined }),
      ...(Number(minutes) > 0 ? { durationMinutes: Number(minutes) } : { durationMinutes: undefined }),
      ...(link.trim() ? { link: link.trim() } : { link: undefined }),
      ...(notes.trim() ? { notes: notes.trim() } : { notes: undefined }),
      updatedAt: now,
    } as Lesson;
    repo.put('lessons', [saved]);
    if (lesson) void study.syncTopic(saved);
    onDone(saved);
  }

  return (
    <form className="rf-section rf-lesson-form" onSubmit={save}>
      <div className="rf-field">
        <label htmlFor="lf-title">Título</label>
        <input id="lf-title" className="rf-input" value={title} onChange={e => setTitle(e.target.value)} autoComplete="off" />
      </div>
      <div className="rf-field-row">
        <div className="rf-field">
          <label htmlFor="lf-subject">Matéria</label>
          <select id="lf-subject" className="rf-input" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
            <option value="">Escolha…</option>
            {subjects.filter(s => !s.archived).sort((a, b) => a.name.localeCompare(b.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value={NEW}>Nova matéria…</option>
          </select>
        </div>
        {subjectId === NEW && (
          <div className="rf-field">
            <label htmlFor="lf-new-subject">Nome da matéria</label>
            <input id="lf-new-subject" className="rf-input" value={newSubject} onChange={e => setNewSubject(e.target.value)} />
          </div>
        )}
      </div>
      <div className="rf-field-row">
        <div className="rf-field">
          <label htmlFor="lf-block">Bloco</label>
          <select id="lf-block" className="rf-input" value={pickedBlock} onChange={e => setBlockId(e.target.value)}>
            {blocks.map(b => <option key={b.id} value={b.id}>{b.title || 'Sem nome'}</option>)}
            <option value={NEW}>Novo bloco…</option>
          </select>
        </div>
        {pickedBlock === NEW && (
          <div className="rf-field">
            <label htmlFor="lf-new-block">Nome do bloco</label>
            <input id="lf-new-block" className="rf-input" value={newBlock} placeholder="Ex.: Semana 1" onChange={e => setNewBlock(e.target.value)} />
          </div>
        )}
      </div>
      <div className="rf-field-row rf-field-row-3">
        <div className="rf-field">
          <label htmlFor="lf-date">Data</label>
          <input id="lf-date" className="rf-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="rf-field">
          <label htmlFor="lf-minutes">Minutos</label>
          <input id="lf-minutes" className="rf-input" inputMode="numeric" value={minutes} onChange={e => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        </div>
        <div className="rf-field">
          <label htmlFor="lf-priority">Importância</label>
          <select id="lf-priority" className="rf-input" value={priority} onChange={e => setPriority(e.target.value as Lesson['priority'] & string)}>
            {IMPORTANCE.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
      </div>
      <div className="rf-field">
        <label htmlFor="lf-link">Link do material</label>
        <input id="lf-link" className="rf-input" type="url" value={link} placeholder="https://" onChange={e => setLink(e.target.value)} />
      </div>
      <div className="rf-field">
        <label htmlFor="lf-notes">Anotações</label>
        <textarea id="lf-notes" rows={2} value={notes} onChange={e => setNotes(e.target.value)} />
      </div>
      <Button type="submit" variant="primary" icon="check" disabled={!canSave}>{lesson ? 'Salvar' : 'Adicionar aula'}</Button>
    </form>
  );
}
