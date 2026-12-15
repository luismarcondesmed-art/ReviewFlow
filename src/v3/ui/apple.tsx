import {
  createContext, type PointerEvent, type ReactNode, use, useEffect, useRef, useState,
} from 'react';
import { Icon, type IconName } from './Icon';

// iOS idioms: large titles that collapse into the navigation bar, activity rings, inset grouped lists,
// widgets and swipe actions.

/* ── Large title → compact title in the navigation bar ─────────────────── */

const NavTitleContext = createContext<(title: string | null) => void>(() => {});
export const NavTitleProvider = NavTitleContext;

export function LargeTitle({ title, eyebrow, children, trailing }: { title: string; eyebrow?: string; children?: ReactNode; trailing?: ReactNode }) {
  const setTitle = use(NavTitleContext);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setTitle(entry.isIntersecting ? null : title), { rootMargin: '-56px 0px 0px 0px' });
    observer.observe(el);
    return () => { observer.disconnect(); setTitle(null); };
  }, [title, setTitle]);
  return (
    <header className="rf-large-title">
      {eyebrow && <p className="rf-eyebrow">{eyebrow}</p>}
      <div className="rf-large-title-row">
        <h1 ref={ref}>{title}</h1>
        {trailing}
      </div>
      {children}
    </header>
  );
}

/* ── Activity rings ─────────────────────────────────────────────────────── */

export interface RingValue { label: string; value: number; goal: number; colour: string; unit?: string }

export function Rings({ rings, size = 132 }: { rings: RingValue[]; size?: number }) {
  const stroke = size * 0.11;
  return (
    <svg className="rf-rings" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + 2);
        const circumference = 2 * Math.PI * radius;
        const progress = r.goal > 0 ? Math.min(r.value / r.goal, 1) : 0;
        return (
          <g key={r.label} transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.colour} strokeOpacity={0.18} strokeWidth={stroke} />
            <circle
              className="rf-ring-arc" cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.colour} strokeWidth={stroke}
              strokeLinecap="round" strokeDasharray={circumference}
              style={{ strokeDashoffset: circumference * (1 - progress) }}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** Small single ring with the percentage in the middle (schedule progress, exam score). */
export function ProgressRing({ value, size = 44, label }: { value: number; size?: number; label: string }) {
  const stroke = 4.5;
  const radius = size / 2 - stroke / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <span className="rf-progress-ring" role="img" aria-label={`${label}: ${Math.round(clamped * 100)}%`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle
          className="rf-ring-arc" cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--accent)" strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={circumference} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ strokeDashoffset: circumference * (1 - clamped) }}
        />
      </svg>
      <span>{Math.round(clamped * 100)}</span>
    </span>
  );
}

/* ── Widgets ────────────────────────────────────────────────────────────── */

export function Widget({
  title, icon, tint, span = 1, children, onClick, label,
}: { title: string; icon: IconName; tint?: string; span?: 1 | 2 | 4; children: ReactNode; onClick?: () => void; label?: string }) {
  const body = (
    <>
      <span className="rf-widget-title"><span className="rf-widget-icon" style={tint ? { color: tint } : undefined}><Icon name={icon} size={15} /></span> {title}</span>
      {children}
    </>
  );
  const className = `rf-widget rf-span-${span}`;
  return onClick
    ? <button type="button" className={`${className} rf-widget-button`} onClick={onClick} title={label}>{body}</button>
    : <section className={className} aria-label={label ?? title}>{body}</section>;
}

/* ── Inset grouped list ─────────────────────────────────────────────────── */

export function InsetGroup({ title, footer, children, trailing, id }: { title?: string; footer?: ReactNode; children: ReactNode; trailing?: ReactNode; id?: string }) {
  return (
    <section className="rf-group" aria-labelledby={title && id ? id : undefined}>
      {(title || trailing) && (
        <div className="rf-group-head">
          {title && <h2 id={id}>{title}</h2>}
          {trailing}
        </div>
      )}
      <ul className="rf-group-list">{children}</ul>
      {footer && <p className="rf-group-footer">{footer}</p>}
    </section>
  );
}

/* ── Swipe actions (touch); the same actions stay reachable by buttons ──── */

export interface SwipeAction { label: string; icon: IconName; tone: 'accent' | 'warn' | 'ok' | 'danger'; run: () => void }

const SWIPE_TRIGGER = 88;

export function SwipeRow({ leading, trailing, children, className }: { leading?: SwipeAction; trailing?: SwipeAction; children: ReactNode; className?: string }) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const locked = useRef<'x' | 'y' | null>(null);

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    locked.current = null;
  };
  const onMove = (e: PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (!locked.current && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      locked.current = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (locked.current === 'x') { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDragging(true); }
    }
    if (locked.current !== 'x') return;
    const limited = (mx > 0 && !leading) || (mx < 0 && !trailing) ? mx / 6 : mx;
    setDx(Math.max(-160, Math.min(160, limited)));
  };
  const onUp = () => {
    if (locked.current === 'x') {
      if (dx > SWIPE_TRIGGER && leading) leading.run();
      if (dx < -SWIPE_TRIGGER && trailing) trailing.run();
    }
    start.current = null;
    locked.current = null;
    setDragging(false);
    setDx(0);
  };

  const showing = dx > 0 ? leading : dx < 0 ? trailing : undefined;
  return (
    <li className={`rf-swipe${className ? ` ${className}` : ''}`}>
      {showing && (
        <div className={`rf-swipe-action rf-swipe-${showing.tone} ${dx > 0 ? 'is-leading' : 'is-trailing'}`} data-armed={Math.abs(dx) > SWIPE_TRIGGER} aria-hidden="true">
          <Icon name={showing.icon} size={20} /> {showing.label}
        </div>
      )}
      <div
        className="rf-swipe-content"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dragging ? 'none' : undefined }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      >
        {children}
      </div>
    </li>
  );
}
