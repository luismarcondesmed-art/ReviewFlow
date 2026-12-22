import type { ReactNode } from 'react';
import { Icon, type IconName } from '../ui/Icon';

// Section and row of Ajustes (iOS Settings style), shared with the sections kept in their own files.

export function Section({ id, title, icon, tint, footer, children, trailing }: {
  id: string; title: string; icon: IconName; tint: string; footer?: ReactNode; children: ReactNode; trailing?: ReactNode;
}) {
  return (
    <section className="rf-pref-section" id={id} aria-labelledby={`${id}-title`}>
      <div className="rf-pref-head">
        <span className="rf-pref-tile" style={{ background: tint }} aria-hidden="true"><Icon name={icon} size={16} /></span>
        <h2 id={`${id}-title`}>{title}</h2>
        {trailing}
      </div>
      <div className="rf-pref-list">{children}</div>
      {footer && <p className="rf-pref-footer">{footer}</p>}
    </section>
  );
}

export function Row({ label, hint, htmlFor, children, wide }: { label: ReactNode; hint?: ReactNode; htmlFor?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="rf-pref-row" data-wide={wide || undefined}>
      <div className="rf-pref-text">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="rf-pref-label">{label}</span>}
        {hint && <small>{hint}</small>}
      </div>
      <div className="rf-pref-control">{children}</div>
    </div>
  );
}
