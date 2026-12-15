import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { DEFAULT_GOALS, type DailyGoals, type Profile, type WeeklyMinutes } from '../../domain/entities';
import { openAccountMenu } from '../AccountSection';
import { rescheduleAll } from '../data/study';
import { useProfile } from '../data/useProfile';
import { useRepository } from '../data/RepositoryProvider';
import { useToday } from '../data/useToday';
import { LargeTitle } from '../ui/apple';
import { ACCENTS, FONTS, setAppearance, TEXT_SIZES, THEMES, useAppearance } from '../ui/appearance';
import { formatMinutes, Help, plural, Skeleton } from '../ui/components';
import { Icon, type IconName } from '../ui/Icon';
import { useToast } from '../ui/toast';

// Ajustes, laid out like the iOS Settings app: grouped sections, each row an icon, a name with a short
// explanation, and its control on the right. Everything saves as soon as it changes.

const DAYS = [
  { i: 1, short: 'Seg', long: 'segunda' }, { i: 2, short: 'Ter', long: 'terça' }, { i: 3, short: 'Qua', long: 'quarta' },
  { i: 4, short: 'Qui', long: 'quinta' }, { i: 5, short: 'Sex', long: 'sexta' }, { i: 6, short: 'Sáb', long: 'sábado' },
  { i: 0, short: 'Dom', long: 'domingo' },
] as const;

/** Ready-made weeks (Sunday first, like WeeklyMinutes). */
const WEEK_PRESETS: { id: string; label: string; minutes: WeeklyMinutes }[] = [
  { id: 'leve', label: 'Leve', minutes: [0, 60, 60, 60, 60, 60, 60] },
  { id: 'regular', label: 'Regular', minutes: [0, 120, 120, 120, 120, 120, 60] },
  { id: 'intensa', label: 'Intensa', minutes: [120, 240, 240, 240, 240, 240, 180] },
];

const RETENTIONS = [
  { id: '0.85', label: '85%', hint: 'Menos revisões; bom para muito conteúdo e pouco tempo.' },
  { id: '0.9', label: '90%', hint: 'O equilíbrio recomendado entre esforço e memória.' },
  { id: '0.95', label: '95%', hint: 'Mais revisões, memória mais firme; pesa no dia a dia.' },
] as const;

const INTERVALS = [
  { id: '180', label: '6 meses' },
  { id: '365', label: '1 ano' },
  { id: '730', label: '2 anos' },
] as const;

const ACCENT_SWATCH: Record<string, string> = { azul: 'light-dark(#0a5bd6, #5b9dff)', tinta: 'light-dark(#2c5aa0, #6ea8ff)', petroleo: 'light-dark(#2f6b5c, #63c7a9)', vinho: 'light-dark(#8e2c48, #f0819f)' };
const FONT_FAMILY: Record<string, string> = { sans: 'var(--font-sans)', 'source-serif': "'Source Serif 4', Georgia, serif", literata: "'Literata', Georgia, serif", newsreader: "'Newsreader', Georgia, serif" };
const THEME_SHORT: Record<string, string> = { auto: 'Auto', light: 'Claro', dark: 'Escuro', amoled: 'Preto' };

const daysUntil = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00`) - Date.parse(`${from}T12:00:00`)) / 86_400_000);
const hours = (m: number) => (m === 0 ? 'Folga' : m % 60 === 0 ? `${m / 60} h` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);

/* ── Building blocks ───────────────────────────────────────────────────── */

function Section({ id, title, icon, tint, footer, children, trailing }: {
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

function Row({ label, hint, htmlFor, children, wide }: { label: ReactNode; hint?: ReactNode; htmlFor?: string; children: ReactNode; wide?: boolean }) {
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

/** − value +. */
function Stepper({ name, value, step, min = 0, max, format = String, onChange }: {
  name: string; value: number; step: number; min?: number; max: number; format?: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <fieldset className="rf-pref-stepper" aria-label={name}>
      <button type="button" aria-label={`Menos: ${name}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <output className="rf-num" aria-live="polite">{format(value)}</output>
      <button type="button" aria-label={`Mais: ${name}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </fieldset>
  );
}

/** A row of options, one pressed (iOS segmented control). */
function Options<T extends string>({ label, value, options, onChange, render }: {
  label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void; render?: (o: { id: T; label: string }) => ReactNode;
}) {
  return (
    <fieldset className="rf-pref-options" aria-label={label}>
      {options.map(o => (
        <button key={o.id} type="button" aria-pressed={value === o.id} title={o.label} aria-label={render ? o.label : undefined} onClick={() => onChange(o.id)}>
          {render ? render(o) : o.label}
        </button>
      ))}
    </fieldset>
  );
}

/* ── Appearance (also used by the visual comparison page) ──────────────── */

export function AppearanceControls() {
  const a = useAppearance();
  return (
    <>
      <Row label="Tema" hint="Automático segue o aparelho.">
        <Options label="Tema" value={a.theme} options={THEMES.map(t => ({ id: t.id, label: THEME_SHORT[t.id] }))} onChange={theme => setAppearance({ theme })} />
      </Row>
      <Row label="Cor de destaque" hint={ACCENTS.find(x => x.id === a.accent)?.label}>
        <Options label="Cor de destaque" value={a.accent} options={ACCENTS} onChange={accent => setAppearance({ accent })}
          render={o => <i className="rf-pref-swatch" style={{ background: ACCENT_SWATCH[o.id] }} />} />
      </Row>
      <Row label="Fonte dos títulos" hint={FONTS.find(x => x.id === a.font)?.hint}>
        <Options label="Fonte dos títulos" value={a.font} options={FONTS} onChange={font => setAppearance({ font })}
          render={o => <span className="rf-pref-font" style={{ fontFamily: FONT_FAMILY[o.id] }}>Aa</span>} />
      </Row>
      <Row label="Tamanho do texto">
        <Options label="Tamanho do texto" value={a.textSize} options={TEXT_SIZES} onChange={textSize => setAppearance({ textSize })}
          render={o => <span className={o.id === 'large' ? 'rf-pref-font rf-pref-font-large' : 'rf-pref-font'}>A</span>} />
      </Row>
    </>
  );
}

/* ── Week editor ───────────────────────────────────────────────────────── */

function WeekEditor({ minutes, onChange }: { minutes: WeeklyMinutes; onChange: (next: WeeklyMinutes) => void }) {
  const set = (day: number, value: number) => {
    const next = [...minutes] as WeeklyMinutes;
    next[day] = value;
    onChange(next);
  };
  const preset = WEEK_PRESETS.find(p => p.minutes.every((m, i) => m === minutes[i]))?.id;
  return (
    <div className="rf-pref-week-wrap">
      <div className="rf-pref-presets">
        <span className="rf-pref-label">Começar de um modelo</span>
        <Options label="Modelo de semana" value={(preset ?? '') as string} options={WEEK_PRESETS} onChange={id => { const p = WEEK_PRESETS.find(x => x.id === id); if (p) onChange([...p.minutes] as WeeklyMinutes); }} />
      </div>
      <ol className="rf-pref-week">
        {DAYS.map(d => {
          const m = minutes[d.i];
          return (
            <li key={d.i} data-off={m === 0 || undefined}>
              <span className="rf-pref-day">{d.short}</span>
              <span className="rf-pref-bar" aria-hidden="true"><span style={{ blockSize: `${Math.min(100, (m / 360) * 100)}%` }} /></span>
              <strong className="rf-num">{hours(m)}</strong>
              <span className="rf-pref-day-steps">
                <button type="button" aria-label={`Menos tempo: ${d.long}`} disabled={m <= 0} onClick={() => set(d.i, Math.max(0, m - 15))}>−</button>
                <button type="button" aria-label={`Mais tempo: ${d.long}`} disabled={m >= 720} onClick={() => set(d.i, Math.min(720, m + 15))}>+</button>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ── Page ──────────────────────────────────────────────────────────────── */

function TextField({ id, value, placeholder, onSave }: { id: string; value?: string; placeholder: string; onSave: (v: string | undefined) => void }) {
  const [text, setText] = useState(value ?? '');
  // Follow changes made elsewhere (another device, the welcome flow) while not editing.
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setText(value ?? ''); }, [value]);
  const commit = () => {
    editing.current = false;
    const next = text.trim() || undefined;
    if (next !== value) onSave(next);
  };
  return (
    <input
      id={id} className="rf-pref-input" placeholder={placeholder} value={text} autoComplete="off"
      onFocus={() => { editing.current = true; }} onChange={e => setText(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
}

export function AjustesPage() {
  const { repo, mode } = useRepository();
  const state = useProfile();
  const today = useToday();
  const toast = useToast();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!state) return <div className="rf-page"><LargeTitle title="Ajustes" /><Skeleton lines={6} /></div>;
  const profile = state.profile;

  const save = (patch: Partial<Profile>) => repo.put('profile', [{ ...profile, ...patch }]).rows[0];
  // Retention, longest interval and exam date shape every schedule: recompute it, after the user settles.
  const saveAndReschedule = (patch: Partial<Profile>) => {
    const next = save(patch);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void rescheduleAll(repo, next).then(n => { if (n) toast({ message: `${plural(n, 'revisão reagendada', 'revisões reagendadas')} com o novo ajuste.` }); });
    }, 1200);
  };

  const goals: DailyGoals = { ...DEFAULT_GOALS, ...profile.goals };
  const setGoal = (key: keyof DailyGoals, value: number) => save({ goals: { ...goals, [key]: value } });
  const weekTotal = profile.weeklyMinutes.reduce((a, b) => a + b, 0);
  const left = profile.examDate ? daysUntil(today, profile.examDate) : undefined;
  const retention = String(profile.fsrs.desiredRetention) as (typeof RETENTIONS)[number]['id'];
  const interval = String(profile.fsrs.maximumIntervalDays);
  const initial = (profile.name ?? '').trim().charAt(0).toUpperCase();

  return (
    <div className="rf-page rf-prefs">
      <LargeTitle title="Ajustes" eyebrow="Salvos na hora" />

      <section className="rf-pref-hero" aria-label="Resumo">
        <span className="rf-pref-avatar" aria-hidden="true">{initial || <Icon name="target" size={22} />}</span>
        <div className="rf-pref-hero-text">
          <strong>{profile.name ? `Olá, ${profile.name}` : 'Seu estudo'}</strong>
          <span>
            {profile.examName ?? 'Sem prova definida'}
            {left !== undefined && (left > 0 ? ` · faltam ${plural(left, 'dia', 'dias')}` : left === 0 ? ' · é hoje' : ' · prova já passou')}
          </span>
        </div>
        <button type="button" className="rf-pref-account" onClick={openAccountMenu}>
          <Icon name={mode === 'cloud' ? 'cloud' : 'cloudOff'} size={16} />
          <span>Conta e dados</span>
          <Icon name="chevronRight" size={14} />
        </button>
      </section>

      <nav className="rf-pref-index" aria-label="Seções dos ajustes">
        {[['objetivo', 'Prova'], ['metas', 'Metas'], ['semana', 'Semana'], ['revisoes', 'Revisões'], ['aparencia', 'Aparência']].map(([id, label]) => (
          <a key={id} href={`#${id}`}>{label}</a>
        ))}
      </nav>

      <Section id="objetivo" title="Prova" icon="target" tint="var(--danger)"
        footer="Com a data, o Hoje mostra se o ritmo dá conta do plano e, nos últimos 14 dias, traz as revisões para antes da prova.">
        <Row label="Seu nome" htmlFor="pref-name"><TextField id="pref-name" value={profile.name} placeholder="Opcional" onSave={name => save({ name })} /></Row>
        <Row label="Prova" htmlFor="pref-exam"><TextField id="pref-exam" value={profile.examName} placeholder="Ex.: Residência USP" onSave={examName => save({ examName })} /></Row>
        <Row label="Data da prova" htmlFor="pref-exam-date" hint={left !== undefined && left > 0 ? `Faltam ${plural(left, 'dia', 'dias')}` : undefined}>
          <input id="pref-exam-date" type="date" className="rf-pref-input rf-pref-date" value={profile.examDate ?? ''} min={today}
            onChange={e => saveAndReschedule({ examDate: e.target.value || undefined })} />
        </Row>
      </Section>

      <Section id="metas" title="Metas do dia" icon="flame" tint="var(--warn)" footer="Aparecem nos anéis do Hoje. O limite de revisões só avisa quando a previsão passa dele; nada é cortado.">
        <Row label="Questões" hint="Somadas de revisões e de estudo livre.">
          <Stepper name="questões por dia" value={goals.questions} step={5} max={300} onChange={v => setGoal('questions', v)} />
        </Row>
        <Row label="Temas novos" hint="Aulas concluídas que entram nas revisões.">
          <Stepper name="temas novos por dia" value={goals.newTopics} step={1} max={20} onChange={v => setGoal('newTopics', v)} />
        </Row>
        <Row label="Limite de revisões" hint="Acima disso o Hoje avisa que o dia está pesado.">
          <Stepper name="limite de revisões por dia" value={goals.reviewLimit} step={5} min={5} max={200} onChange={v => setGoal('reviewLimit', v)} />
        </Row>
      </Section>

      <Section id="semana" title="Semana de estudo" icon="clock" tint="var(--ring-2)"
        trailing={<span className="rf-pref-total rf-num">{formatMinutes(weekTotal)} por semana</span>}
        footer="Tempo disponível em cada dia. O plano distribui as aulas e a agenda avisa os dias que passam do limite.">
        <WeekEditor minutes={profile.weeklyMinutes} onChange={weeklyMinutes => save({ weeklyMinutes })} />
      </Section>

      <Section id="revisoes" title="Revisões (FSRS-7)" icon="review" tint="var(--accent)"
        footer="Mudar estes ajustes reagenda as revisões e os flashcards que já existem.">
        <Row
          label={<>Retenção desejada <Help title="retenção desejada"><p>A chance de você lembrar de um tema no dia da revisão. 90% é o equilíbrio recomendado: mais alto significa revisões mais frequentes.</p></Help></>}
          hint={RETENTIONS.find(r => r.id === retention)?.hint}
        >
          <Options label="Retenção desejada" value={retention} options={RETENTIONS}
            onChange={v => saveAndReschedule({ fsrs: { ...profile.fsrs, desiredRetention: Number(v) } })} />
        </Row>
        <Row label="Intervalo máximo" hint="O maior espaço entre duas revisões de um mesmo tema.">
          <Options label="Intervalo máximo" value={interval} options={INTERVALS}
            onChange={v => saveAndReschedule({ fsrs: { ...profile.fsrs, maximumIntervalDays: Number(v) } })} />
        </Row>
      </Section>

      <Section id="aparencia" title="Aparência" icon="palette" tint="var(--subject-4)"
        trailing={<Link to="/visual" className="rf-pref-link" viewTransition>Comparar estilos</Link>}
        footer="Vale só para este aparelho.">
        <AppearanceControls />
      </Section>

      <p className="rf-pref-about">ReviewFlow 3.0 · <a href="/classico/">abrir a versão clássica (2.0)</a></p>
    </div>
  );
}
