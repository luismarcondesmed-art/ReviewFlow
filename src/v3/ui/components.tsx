import { type ButtonHTMLAttributes, type CSSProperties, type ReactNode, useEffect, useId, useRef } from 'react';
import type { SchedulePriority } from '../../domain/schedule/format';
import { Icon, type IconName } from './Icon';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'secondary', icon, busy, children, className, type = 'button', ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: IconName; busy?: boolean }) {
  return (
    // biome-ignore lint/a11y/useButtonType: `type` comes from props and defaults to "button".
    <button
      type={type}
      className={`rf-btn rf-btn-${variant}${className ? ` ${className}` : ''}`}
      aria-busy={busy || undefined}
      {...rest}
      disabled={rest.disabled || busy}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

/** "?" button that opens a short explanation. Uses the native Popover API (light dismiss, Esc, focus). */
export function Help({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <>
      <button type="button" className="rf-help" popoverTarget={id} aria-label={`O que é ${title}?`}>
        <Icon name="help" size={16} />
      </button>
      <div id={id} popover="auto" className="rf-popover" role="dialog" aria-label={title}>
        <p className="rf-popover-title">{title}</p>
        <div className="rf-popover-body">{children}</div>
        <button type="button" className="rf-btn rf-btn-ghost" popoverTarget={id} popoverTargetAction="hide">Entendi</button>
      </div>
    </>
  );
}

const SUBJECT_COLOURS = 8;

/** Stable colour slot for a subject id (until subjects carry an explicit colour). */
export function subjectColour(subjectId: string, explicit?: string) {
  if (explicit && /^subject-[1-8]$/.test(explicit)) return `var(--${explicit})`;
  let hash = 0;
  for (const ch of subjectId) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return `var(--subject-${(Math.abs(hash) % SUBJECT_COLOURS) + 1})`;
}

export function SubjectChip({ id, name, colour }: { id: string; name: string; colour?: string }) {
  return (
    <span className="rf-chip" style={{ '--chip': subjectColour(id, colour) } as CSSProperties}>
      <span className="rf-chip-dot" aria-hidden="true" />
      {name}
    </span>
  );
}

const PRIORITY_LEVEL: Record<SchedulePriority, { dots: number; label: string }> = {
  essential: { dots: 3, label: 'Essencial' },
  high: { dots: 2, label: 'Alta' },
  medium: { dots: 1, label: 'Média' },
  low: { dots: 0, label: 'Baixa' },
  optional: { dots: 0, label: 'Opcional' },
};

/** Priority shown as shape and text, never colour alone. */
export function Priority({ value }: { value?: SchedulePriority }) {
  if (!value) return null;
  const { dots, label } = PRIORITY_LEVEL[value];
  return (
    <span className={`rf-priority rf-priority-${value}`} title={`Prioridade ${label.toLowerCase()}`}>
      {dots > 0 && <span aria-hidden="true">{'●'.repeat(dots)}</span>}
      <span className={dots > 0 ? 'rf-sr' : undefined}>{label}</span>
    </span>
  );
}

/** Radio group drawn as a segmented control. */
export function Segmented<T extends string>({
  label, value, options, onChange,
}: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="rf-segmented">
      <legend>{label}</legend>
      <div>
        {options.map(o => (
          <label key={o.id}>
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="rf-switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" aria-checked={checked} checked={checked} onChange={e => onChange(e.target.checked)} />
    </label>
  );
}

/** Planned minutes against the time available today. */
export function LoadBar({ planned, available }: { planned: number; available: number }) {
  const ratio = available > 0 ? planned / available : planned > 0 ? 2 : 0;
  const state = ratio > 1 ? 'over' : ratio > .85 ? 'full' : 'ok';
  const text = available > 0 ? `${formatMinutes(planned)} de ${formatMinutes(available)}` : `${formatMinutes(planned)} (dia livre)`;
  return (
    <div className={`rf-load rf-load-${state}`}>
      {/* The bar is decoration; the text says the same for screen readers. */}
      <div className="rf-load-track" aria-hidden="true">
        <span style={{ inlineSize: `${Math.min(100, ratio * 100)}%` }} />
      </div>
      <span className="rf-load-text"><span className="rf-sr">Carga do dia: </span>{text}{state === 'over' ? ' · acima do seu tempo' : ''}</span>
    </div>
  );
}

/** "1 aula", "3 aulas": a count with the right form of the noun. */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

export function EmptyState({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rf-empty">
      <span className="rf-empty-icon"><Icon name={icon} size={28} /></span>
      <p className="rf-empty-title">{title}</p>
      {children && <p className="rf-empty-text">{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rf-skeleton" role="status" aria-label="Carregando">
      {/* biome-ignore lint/suspicious/noArrayIndexKey: static placeholder lines that never reorder. */}
      {Array.from({ length: lines }, (_, i) => <span key={i} style={{ inlineSize: `${90 - i * 17}%` }} />)}
    </div>
  );
}

/**
 * Modal built on <dialog>: a bottom sheet on phones, a centred panel on larger screens.
 * The browser handles focus trapping, Esc and the inert background.
 */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; keyboard users have Esc and the close button.
    <dialog ref={ref} className="rf-sheet" aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="rf-icon-btn" aria-label="Fechar" onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="rf-sheet-body">{children}</div>
    </dialog>
  );
}

export function Card({ children, className, as: Tag = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article'; 'aria-labelledby'?: string }) {
  return <Tag className={`rf-card${className ? ` ${className}` : ''}`} {...rest}>{children}</Tag>;
}
