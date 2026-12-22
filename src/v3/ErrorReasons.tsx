import type { ErrorCounts } from '../domain/entities';
import { ERROR_REASONS } from './data/plan';

/** "Por que errei?": how many of the wrong answers had each reason. Used wherever questions are logged. */
export function ErrorReasons({ wrong, value, onChange }: { wrong: number; value: ErrorCounts; onChange: (next: ErrorCounts) => void }) {
  if (wrong <= 0) return null;
  const used = Object.values(value).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <fieldset className="rf-reasons">
      <legend>Por que errei? <span className="rf-muted rf-num">({used} de {wrong})</span></legend>
      <div>
        {ERROR_REASONS.map(r => (
          <label key={r.id} className="rf-reason" data-on={(value[r.id] ?? 0) > 0} title={r.hint}>
            <span>{r.label}</span>
            <input type="number" min={0} max={wrong} inputMode="numeric" value={value[r.id] ?? ''} aria-label={`Erros: ${r.label}`}
              onChange={e => onChange({ ...value, [r.id]: Math.min(wrong, Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || 0) })} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
