import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { importSchedule } from '../../data/repository';
import { parseSchedule } from '../../domain/schedule/validate';
import { useCollection } from '../data/useCollection';
import { useProfile } from '../data/useProfile';
import { type Preset, PRESETS, presetToSchedule } from '../data/presets';
import { useRepository } from '../data/RepositoryProvider';
import { useToday } from '../data/useToday';
import { InsetGroup, LargeTitle } from '../ui/apple';
import { Button, Segmented, Sheet } from '../ui/components';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/toast';

const PER_DAY = [1, 2, 3, 4, 5].map(n => ({ id: String(n), label: String(n) }));

export const AI_PROMPT = `Você vai transformar um material de estudo em um plano de estudos no formato JSON do app ReviewFlow.

O MATERIAL vem logo abaixo, depois de "MATERIAL:". Pode ser:
- o conteúdo programático de um edital de concurso (lista de disciplinas e tópicos numerados);
- uma lista de temas ou tópicos para estudar com questões;
- a lista de aulas de um curso (texto, prints ou PDF).

COMO CONVERTER
1. Cada disciplina do material vira um bloco ("blocks"). Mantenha a ordem do material.
2. Cada tópico vira um item de estudo ("lessons"):
   - "title": o tópico em até 90 caracteres, sem a numeração.
   - "subject": a disciplina (igual para todos os tópicos do bloco).
   - "notes": o texto completo do tópico, como está no material, com subtópicos.
   - "extra": { "item": "a numeração do material, ex.: 3.2" } quando houver.
3. Tópicos longos, que juntam assuntos diferentes (separados por ponto e vírgula ou com vários subitens), viram um item por assunto. Itens curtos demais do mesmo assunto podem ser unidos. Não invente assuntos que não estão no material.
4. "priority" (essential | high | medium | low | optional): use o peso da disciplina ou o número de questões quando o material informar; se não informar, use a incidência típica do assunto em provas dessa banca ou área. Na dúvida, use "medium".
5. "durationMinutes": estimativa do tempo de estudo do tópico (30 a 120).
6. Não coloque datas: o app distribui pelos dias de estudo.
7. Preencha "title" (nome do concurso ou curso), "source" (banca, curso ou professor), "track" e, se souber, "examDate" (AAAA-MM-DD).

Responda SOMENTE com o JSON, sem comentários, neste formato:

{
  "format": "reviewflow.schedule",
  "version": 1,
  "title": "Concurso X — Cargo Y",
  "source": "Banca",
  "track": "concurso",
  "examDate": "AAAA-MM-DD",
  "blocks": [
    {
      "title": "Língua Portuguesa",
      "lessons": [
        {
          "title": "Interpretação de texto",
          "subject": "Língua Portuguesa",
          "priority": "essential",
          "durationMinutes": 60,
          "notes": "1. Compreensão e interpretação de textos de gêneros variados.",
          "extra": { "item": "1" }
        }
      ]
    }
  ]
}

"track" é um destes: concurso, residencia, graduacao, vestibular, idiomas, outro.

MATERIAL:
`;

function AddPresetSheet({ preset, onClose }: { preset: Preset | null; onClose: () => void }) {
  const { repo } = useRepository();
  const profile = useProfile()?.profile;
  const today = useToday();
  const toast = useToast();
  const navigate = useNavigate();
  const [start, setStart] = useState(today);
  const [perDay, setPerDay] = useState('3');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!preset) return;
    setBusy(true);
    setError(null);
    try {
      const items = await preset.load();
      const parsed = parseSchedule(presetToSchedule(preset, items, { start, perDay: Number(perDay), weeklyMinutes: profile?.weeklyMinutes }));
      if (!parsed.ok) throw new Error(parsed.errors[0]?.message ?? 'Cronograma inválido');
      const { stats, schedule } = await importSchedule(repo, parsed.schedule, { origin: 'preset' });
      toast({ message: `${schedule.title}: ${stats.added} aulas novas${stats.kept + stats.updated ? `, ${stats.kept + stats.updated} mantidas` : ''}` });
      onClose();
      navigate(`/cronograma/${encodeURIComponent(schedule.id)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={preset !== null} title={preset?.title ?? ''} onClose={onClose}>
      <p className="rf-muted">{preset?.description}</p>
      <div className="rf-field">
        <label htmlFor="preset-start">Começar em</label>
        <input id="preset-start" className="rf-input" type="date" value={start} onChange={e => setStart(e.target.value || today)} />
      </div>
      <Segmented label="Aulas por dia" value={perDay} options={PER_DAY} onChange={setPerDay} />
      <p className="rf-muted rf-small">As aulas vão para os dias em que você tem tempo de estudo (Ajustes). Adicionar de novo redistribui as datas e mantém o que já foi concluído.</p>
      {error && <p role="alert" className="rf-alert rf-alert-error">{error}</p>}
      <Button variant="primary" icon="plus" busy={busy} onClick={() => void add()}>{busy ? 'Adicionando…' : 'Adicionar cronograma'}</Button>
    </Sheet>
  );
}

/** Copyable prompt for an external AI, opened on demand from Cronograma (never shown on a page by default). */
export function AiPromptSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(AI_PROMPT);
      toast({ message: 'Prompt copiado. Cole no ChatGPT ou no Claude junto com o material.' });
    } catch {
      toast({ message: 'Não foi possível copiar. Abra o prompt e copie à mão.' });
    }
  }

  return (
    <Sheet open={open} title="Gerar com IA" onClose={onClose}>
      <p className="rf-muted">
        Copie o prompt, cole no ChatGPT, Claude ou Gemini e, logo depois de “MATERIAL:”, cole o conteúdo do edital, a lista de temas ou as aulas (texto, prints ou PDF).
        Depois importe aqui o JSON que ele devolver.
      </p>
      <Button variant="primary" icon="sparkles" onClick={() => void copyPrompt()}>Copiar prompt</Button>
      <details className="rf-disclosure">
        <summary>Ver o prompt</summary>
        <pre className="rf-prompt">{AI_PROMPT}</pre>
      </details>
    </Sheet>
  );
}

export function PresetsPage() {
  const schedules = useCollection('schedules');
  const [chosen, setChosen] = useState<Preset | null>(null);
  const added = new Set(schedules?.map(s => s.id));

  return (
    <div className="rf-page">
      <Link to="/cronograma" className="rf-back" viewTransition><Icon name="chevronLeft" size={18} /> Plano de estudo</Link>
      <LargeTitle title="Cronogramas prontos" eyebrow="Adicionar" />

      <InsetGroup id="prontos-title" title="Prontos">
        {PRESETS.map(p => (
          <li key={p.code}>
            <button type="button" className="rf-cell rf-cell-button" onClick={() => setChosen(p)}>
              <span className="rf-app-icon" style={{ background: p.tint }}><Icon name="book" size={18} /></span>
              <span className="rf-cell-stack">
                <span className="rf-cell-title">{p.title}</span>
                <small>{p.description}</small>
              </span>
              {added.has(`preset-${p.code}`) ? <span className="rf-badge-ok">Adicionado</span> : <Icon name="chevronRight" size={16} />}
            </button>
          </li>
        ))}
      </InsetGroup>

      <AddPresetSheet key={chosen?.code ?? 'none'} preset={chosen} onClose={() => setChosen(null)} />
    </div>
  );
}
