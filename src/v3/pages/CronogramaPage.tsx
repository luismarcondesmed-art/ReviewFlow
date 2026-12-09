import { type FormEvent, useState } from 'react';
import { importSchedule } from '../../data/repository';
import { formatScheduleIssues, parseSchedule } from '../../domain/schedule/validate';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';

type Result =
  | { kind: 'error'; lines: string[] }
  | { kind: 'ok'; title: string; summary: string; warnings: string[] };

export function CronogramaPage() {
  const { repo } = useRepository();
  const schedules = useCollection('schedules');
  const lessons = useCollection('lessons');
  const [text, setText] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseSchedule(text);
    if (!parsed.ok) { setResult({ kind: 'error', lines: formatScheduleIssues(parsed.errors) }); return; }
    setBusy(true);
    try {
      const { stats, schedule } = await importSchedule(repo, parsed.schedule);
      setResult({
        kind: 'ok', title: schedule.title,
        summary: `${stats.added} aula(s) nova(s), ${stats.updated} atualizada(s), ${stats.removed} removida(s), ${stats.kept} sem mudança.`,
        warnings: formatScheduleIssues(parsed.warnings),
      });
      setText('');
    } catch (error) {
      setResult({ kind: 'error', lines: [error instanceof Error ? error.message : String(error)] });
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (file) setText(await file.text());
  }

  return (
    <section aria-labelledby="cronograma-title">
      <h1 id="cronograma-title">Cronograma</h1>

      <h2>Seus cronogramas</h2>
      {schedules === undefined ? <p role="status">Carregando…</p>
        : schedules.length === 0 ? <p className="rf-muted">Nenhum cronograma ainda.</p>
        : (
          <ul className="rf-list" aria-label="Cronogramas">
            {schedules.map(s => (
              <li key={s.id}>
                <strong>{s.title}</strong>
                <span className="rf-muted"> · {lessons?.filter(l => l.scheduleId === s.id).length ?? '…'} aulas</span>
              </li>
            ))}
          </ul>
        )}

      <h2>Importar JSON</h2>
      <form onSubmit={onSubmit} className="rf-form">
        <label htmlFor="schedule-file">Arquivo .json</label>
        <input id="schedule-file" type="file" accept="application/json,.json" onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <label htmlFor="schedule-json">Ou cole o JSON</label>
        <textarea id="schedule-json" rows={8} value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
        <button type="submit" disabled={busy || !text.trim()}>{busy ? 'Importando…' : 'Importar'}</button>
      </form>

      {result?.kind === 'error' && (
        <div role="alert" className="rf-error">
          <p>Não foi possível importar:</p>
          <ul>{result.lines.map(line => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
      {result?.kind === 'ok' && (
        <div role="status" className="rf-ok">
          <p><strong>{result.title}</strong> importado. {result.summary}</p>
          {result.warnings.length > 0 && <ul>{result.warnings.map(line => <li key={line}>{line}</li>)}</ul>}
        </div>
      )}
    </section>
  );
}
