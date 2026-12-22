import { type FormEvent, useState } from 'react';
import { addDays } from '../domain/dates';
import { newId, type Task } from '../domain/entities';
import { useRepository } from './data/RepositoryProvider';
import { nextOrder, tasksForDay } from './data/tasks';
import { useCollection } from './data/useCollection';
import { Icon } from './ui/Icon';
import { useToast } from './ui/toast';

// "Tarefas do dia": a quick to-do list next to lessons and reviews. Unfinished tasks from earlier
// days carry over to today; the arrows plan another day. The agenda shows the card of the day picked there.

const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'numeric' });

function dayName(day: string, today: string) {
  if (day === today) return 'Hoje';
  if (day === addDays(today, 1)) return 'Amanhã';
  if (day === addDays(today, -1)) return 'Ontem';
  return new Date(`${day}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric' });
}

function TaskRow({ task, today }: { task: Task; today: string }) {
  const { repo } = useRepository();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(task.title);
  const save = (patch: Partial<Task>) => repo.put('tasks', [{ ...task, ...patch, updatedAt: Date.now() }]);
  const carried = !task.done && task.date < today;

  const commit = () => {
    setEditing(false);
    const title = text.trim();
    if (title && title !== task.title) save({ title });
    else setText(task.title);
  };

  return (
    <li className="rf-task" data-done={task.done || undefined}>
      <label className="rf-check">
        <input type="checkbox" checked={task.done} aria-label={task.title} onChange={() => save(task.done ? { done: false, doneAt: undefined } : { done: true, doneAt: Date.now() })} />
        <span><Icon name="check" size={14} /></span>
      </label>
      {editing ? (
        <input
          className="rf-input rf-input-compact rf-task-edit" value={text} aria-label={`Editar “${task.title}”`}
          ref={el => el?.focus()}
          onChange={e => setText(e.target.value)} onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setText(task.title); setEditing(false); } }}
        />
      ) : (
        <button type="button" className="rf-task-title" onClick={() => setEditing(true)} aria-label={`${task.title}. Editar`}>
          {task.title}
          {carried && <small className="rf-task-since">desde {shortDay(task.date)}</small>}
        </button>
      )}
      <button
        type="button" className="rf-row-action" aria-label={`Excluir “${task.title}”`}
        onClick={() => { repo.remove('tasks', [task.id]); toast({ message: 'Tarefa excluída', undo: () => repo.put('tasks', [task]) }); }}
      >
        <Icon name="trash" size={16} />
      </button>
    </li>
  );
}

export function TasksCard({ today, date }: { today: string; date?: string }) {
  const { repo } = useRepository();
  const tasks = useCollection('tasks');
  // Kept as a distance from today, so an app left open overnight moves on to the new day.
  const [offset, setOffset] = useState(0);
  const day = date ?? addDays(today, offset);
  const [title, setTitle] = useState('');
  const shown = tasks ? tasksForDay(tasks, day, today) : [];
  const done = shown.filter(t => t.done).length;

  function add(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    const now = Date.now();
    repo.put('tasks', [{ id: newId(), title: text, date: day, done: false, order: nextOrder(tasks ?? []), createdAt: now, updatedAt: now }]);
    setTitle('');
  }

  return (
    <section className="rf-card rf-tasks" aria-labelledby="tasks-title">
      <div className="rf-card-head">
        <h2 id="tasks-title" className="rf-card-title">Tarefas</h2>
        {!date && <div className="rf-tasks-day">
          <button type="button" className="rf-icon-button" aria-label="Dia anterior" onClick={() => setOffset(offset - 1)}><Icon name="chevronLeft" size={16} /></button>
          <button type="button" className="rf-link-button" onClick={() => setOffset(0)} aria-label={`${dayName(day, today)}. Voltar para hoje`}>{dayName(day, today)}</button>
          <button type="button" className="rf-icon-button" aria-label="Próximo dia" onClick={() => setOffset(offset + 1)}><Icon name="chevronRight" size={16} /></button>
        </div>}
        {shown.length > 0 && <span className="rf-count rf-num">{done}/{shown.length}</span>}
      </div>
      <form onSubmit={add} className="rf-task-add">
        <label htmlFor="task-new" className="rf-sr">Nova tarefa para {dayName(day, today).toLowerCase()}</label>
        <input id="task-new" className="rf-input" value={title} placeholder="Ex.: 20 questões de Cardiologia" autoComplete="off" onChange={e => setTitle(e.target.value)} />
        <button type="submit" className="rf-icon-button" aria-label="Adicionar tarefa" disabled={!title.trim()}><Icon name="plus" size={18} /></button>
      </form>
      {tasks === undefined ? null : shown.length === 0 ? (
        <p className="rf-muted rf-small">{day === today ? 'Nada anotado para hoje. Escreva até três coisas e pressione Enter.' : 'Nada anotado para este dia.'}</p>
      ) : (
        <ul className="rf-task-list">{shown.map(t => <TaskRow key={t.id} task={t} today={today} />)}</ul>
      )}
    </section>
  );
}
