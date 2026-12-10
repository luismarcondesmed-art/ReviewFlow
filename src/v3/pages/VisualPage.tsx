import { useState } from 'react';
import type { SchedulePriority } from '../../domain/schedule/format';
import { ACCENTS, FONTS, setAppearance, THEMES, useAppearance } from '../ui/appearance';
import { Button, Card, EmptyState, formatMinutes, Help, LoadBar, Priority, Segmented, Sheet, Skeleton, SubjectChip, Switch } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';

// Stage 4 preview: pick the font and accent on a sample "Hoje", and see every base component.
// Nothing here touches the study data.

const SAMPLE: { id: string; title: string; subject: string; minutes: number; priority: SchedulePriority; done?: boolean }[] = [
  { id: 'a', title: 'Controle de constitucionalidade', subject: 'Direito Constitucional', minutes: 50, priority: 'essential' },
  { id: 'b', title: 'Limites e continuidade', subject: 'Cálculo I', minutes: 40, priority: 'high' },
  { id: 'c', title: 'Insuficiência cardíaca', subject: 'Cardiologia', minutes: 30, priority: 'medium', done: true },
  { id: 'd', title: 'Present perfect × simple past', subject: 'Inglês', minutes: 25, priority: 'low' },
];

const ACCENT_SAMPLE: Record<string, string> = { petroleo: '#2f5d50', tinta: '#28497a', vinho: '#7a2a3a' };

function SampleToday() {
  const [done, setDone] = useState(() => new Set(SAMPLE.filter(s => s.done).map(s => s.id)));
  const next = SAMPLE.find(s => !done.has(s.id));
  const planned = SAMPLE.reduce((sum, s) => sum + s.minutes, 0);
  const toggle = (id: string) => setDone(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <div className="rf-page">
      <header className="rf-today-head">
        <p className="rf-eyebrow">quarta-feira</p>
        <p className="rf-today-date">Hoje, <em>9 de dezembro</em></p>
        <LoadBar planned={planned} available={180} />
      </header>
      {next && (
        <Card className="rf-next">
          <p className="rf-eyebrow">Próximo</p>
          <p className="rf-next-title">{next.title}</p>
          <div className="rf-row-meta">
            <SubjectChip id={next.subject} name={next.subject} />
            <span className="rf-row-side"><Icon name="clock" size={14} /> {formatMinutes(next.minutes)}</span>
            <Priority value={next.priority} />
          </div>
          <div className="rf-next-actions">
            <Button variant="primary" icon="check" onClick={() => toggle(next.id)}>Concluir</Button>
            <Button icon="book">Material</Button>
          </div>
        </Card>
      )}
      <ul className="rf-rows" aria-label="Aulas de exemplo">
        {SAMPLE.map(s => (
          <li key={s.id} className="rf-row" data-done={done.has(s.id)}>
            <label className="rf-check">
              <input type="checkbox" checked={done.has(s.id)} onChange={() => toggle(s.id)} aria-label={s.title} />
              <span><Icon name="check" size={14} /></span>
            </label>
            <div className="rf-row-main">
              <span className="rf-row-title">{s.title}</span>
              <span className="rf-row-meta"><SubjectChip id={s.subject} name={s.subject} /><Priority value={s.priority} /></span>
            </div>
            <span className="rf-row-side">{formatMinutes(s.minutes)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function VisualPage() {
  const a = useAppearance();
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);
  return (
    <div className="rf-page">
      <header className="rf-page-head">
        <p className="rf-eyebrow">Etapa 4 · escolha</p>
        <h1>Visual do ReviewFlow</h1>
        <p className="rf-muted">Toque numa fonte e numa cor: o app inteiro muda na hora. Dá para trocar depois em Ajustes.</p>
      </header>

      <section className="rf-section" aria-labelledby="fonte-title">
        <h2 id="fonte-title">Fonte</h2>
        <div className="rf-swatches">
          {FONTS.map(f => (
            <button key={f.id} type="button" className="rf-swatch" aria-pressed={a.font === f.id} onClick={() => setAppearance({ font: f.id })}>
              <span className="rf-swatch-sample" style={{ fontFamily: f.id === 'source-serif' ? 'Source Serif' : f.label }}>Aa</span>
              <strong>{f.label}</strong>
              <small>{f.hint}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="rf-section" aria-labelledby="cor-title">
        <h2 id="cor-title">Cor de destaque</h2>
        <div className="rf-swatches">
          {ACCENTS.map(c => (
            <button key={c.id} type="button" className="rf-swatch" aria-pressed={a.accent === c.id} onClick={() => setAppearance({ accent: c.id })}>
              <span className="rf-swatch-colour" style={{ background: ACCENT_SAMPLE[c.id] }} />
              <strong>{c.label}</strong>
            </button>
          ))}
        </div>
        <Segmented label="Tema" value={a.theme} options={THEMES} onChange={theme => setAppearance({ theme })} />
      </section>

      <section className="rf-section" aria-labelledby="previa-title">
        <h2 id="previa-title">Prévia da tela Hoje</h2>
        <Card><SampleToday /></Card>
      </section>

      <section className="rf-section" aria-labelledby="componentes-title">
        <h2 id="componentes-title">Componentes</h2>
        <Card>
          <div className="rf-section">
            <div className="rf-gallery">
              <Button variant="primary" icon="plus">Primário</Button>
              <Button>Secundário</Button>
              <Button variant="ghost">Discreto</Button>
              <Button variant="danger">Apagar</Button>
              <Button variant="primary" busy>Salvando…</Button>
            </div>
            <div className="rf-gallery">
              <SubjectChip id="Cálculo I" name="Cálculo I" />
              <SubjectChip id="Cardiologia" name="Cardiologia" />
              <SubjectChip id="Direito Penal" name="Direito Penal" />
              <Priority value="essential" /><Priority value="high" /><Priority value="medium" /><Priority value="low" />
              <span>Explicação <Help title="explicação em botão"><p>Conceitos novos ganham um “?” em vez de um parágrafo fixo na tela.</p></Help></span>
            </div>
            <LoadBar planned={60} available={120} />
            <LoadBar planned={110} available={120} />
            <LoadBar planned={180} available={120} />
            <Switch label="Pomodoro" checked={switchOn} onChange={setSwitchOn} />
            <div className="rf-gallery">
              <Button onClick={() => toast({ message: 'Aula concluída', undo: () => toast({ message: 'Desfeito' }) })}>Mostrar aviso</Button>
              <Button onClick={() => setSheet(true)}>Abrir painel</Button>
            </div>
            <Skeleton lines={2} />
            <EmptyState icon="calendar" title="Estado vazio">Uma frase curta e uma ação.</EmptyState>
          </div>
        </Card>
      </section>

      <Sheet open={sheet} title="Painel" onClose={() => setSheet(false)}>
        <p>No celular abre de baixo para cima; no computador, no centro. Esc ou um toque fora fecha.</p>
        <Button variant="primary" onClick={() => setSheet(false)}>Ok</Button>
      </Sheet>
    </div>
  );
}
