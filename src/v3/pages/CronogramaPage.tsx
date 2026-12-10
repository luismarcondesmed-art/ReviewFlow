import { type FormEvent, useState } from 'react';
import { importSchedule } from '../../data/repository';
import { formatScheduleIssues, parseSchedule } from '../../domain/schedule/validate';
import { useCollection } from '../data/useCollection';
import { useRepository } from '../data/RepositoryProvider';
import { Button, Card, EmptyState, Help, Sheet, Skeleton } from '../ui/components';
import { Icon } from '../ui/Icon';

type Result = { title: string; summary: string; warnings: string[] };

export function CronogramaPage() {
  const schedules = useCollection('schedules');
  const lessons = useCollection('lessons');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  return (
    <div className="rf-page">
      <header className="rf-page-head">
        <h1>Cronograma</h1>
        <p className="rf-muted">Seus planos de estudo, aula por aula.</p>
      </header>

      {result && (
        <div role="status" className="rf-alert rf-alert-ok">
          <p><strong>{result.title}</strong> importado. {result.summary}</p>
          {result.warnings.length > 0 && <ul className="rf-issues">{result.warnings.map(line => <li key={line}>{line}</li>)}</ul>}
        </div>
      )}

      <section className="rf-section" aria-labelledby="meus-title">
        <h2 id="meus-title">Seus cronogramas</h2>
        {schedules === undefined ? <Skeleton lines={2} /> : schedules.length === 0 ? (
          <EmptyState icon="calendar" title="Nenhum cronograma ainda">
            Comece por um pronto, importe um arquivo ou gere um com IA.
          </EmptyState>
        ) : (
          <ul className="rf-rows" aria-label="Cronogramas">
            {schedules.map(s => {
              const own = lessons?.filter(l => l.scheduleId === s.id);
              const done = own?.filter(l => l.status === 'done').length ?? 0;
              const total = own?.length ?? 0;
              return (
                <li key={s.id}>
                  <Card as="article" className="rf-schedule">
                    <p className="rf-schedule-title">{s.title}</p>
                    <p className="rf-row-side">{own ? `${total} aulas · ${done} concluída(s)` : '…'}</p>
                    <div className="rf-progress" aria-hidden="true"><span style={{ inlineSize: `${total ? (done / total) * 100 : 0}%` }} /></div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rf-section" aria-labelledby="adicionar-title">
        <h2 id="adicionar-title">Adicionar cronograma</h2>
        <div className="rf-options">
          <button type="button" className="rf-option" disabled>
            <Icon name="book" /><strong>Usar um pronto</strong><span>Modelos de cursos conhecidos. Em breve.</span>
          </button>
          <button type="button" className="rf-option" onClick={() => setImporting(true)}>
            <Icon name="upload" /><strong>Importar arquivo ou JSON</strong><span>De um arquivo .json ou colando o texto.</span>
          </button>
          <button type="button" className="rf-option" disabled>
            <Icon name="palette" /><strong>Gerar com IA</strong><span>Transforme prints e PDFs em cronograma. Em breve.</span>
          </button>
        </div>
      </section>

      <ImportSheet
        open={importing}
        onClose={() => setImporting(false)}
        onImported={r => { setResult(r); setImporting(false); }}
      />
    </div>
  );
}

function ImportSheet({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: (r: Result) => void }) {
  const { repo } = useRepository();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseSchedule(text);
    if (!parsed.ok) { setErrors(formatScheduleIssues(parsed.errors)); return; }
    setBusy(true);
    try {
      const { stats, schedule } = await importSchedule(repo, parsed.schedule);
      setErrors(null);
      setText('');
      onImported({
        title: schedule.title,
        summary: `${stats.added} aula(s) nova(s), ${stats.updated} atualizada(s), ${stats.removed} removida(s), ${stats.kept} sem mudança.`,
        warnings: formatScheduleIssues(parsed.warnings),
      });
    } catch (error) {
      setErrors([error instanceof Error ? error.message : String(error)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} title="Importar cronograma" onClose={onClose}>
      <form onSubmit={onSubmit} className="rf-section">
        <p className="rf-muted">
          Formato ReviewFlow (JSON).{' '}
          <Help title="o formato do cronograma">
            <p>Um arquivo com o título do cronograma, blocos (semanas ou módulos) e aulas com matéria, data e duração.</p>
            <p>Importar de novo o mesmo cronograma atualiza as aulas e mantém o que você já concluiu.</p>
          </Help>
        </p>
        <div className="rf-field">
          <label htmlFor="schedule-file">Arquivo .json</label>
          <input
            id="schedule-file" type="file" accept="application/json,.json"
            onChange={e => { const file = e.target.files?.[0]; if (file) void file.text().then(setText); e.target.value = ''; }}
          />
        </div>
        <div className="rf-field">
          <label htmlFor="schedule-json">Ou cole o JSON</label>
          <textarea id="schedule-json" rows={8} value={text} onChange={e => setText(e.target.value)} spellCheck={false} />
        </div>
        {errors && (
          <div role="alert" className="rf-alert rf-alert-error">
            <p>Não foi possível importar:</p>
            <ul className="rf-issues">{errors.map(line => <li key={line}>{line}</li>)}</ul>
          </div>
        )}
        <Button type="submit" variant="primary" busy={busy} disabled={!text.trim()}>{busy ? 'Importando…' : 'Importar'}</Button>
      </form>
    </Sheet>
  );
}
