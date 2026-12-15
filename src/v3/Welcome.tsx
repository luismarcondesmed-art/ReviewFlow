import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { defaultProfile, type WeeklyMinutes } from '../domain/entities';
import { useRepository } from './data/RepositoryProvider';
import { useCollection } from './data/useCollection';
import { useProfile } from './data/useProfile';
import { Button, formatMinutes } from './ui/components';
import { Icon } from './ui/Icon';

// First run: three short steps (goal, time per day, first plan) shown on Hoje when the account has
// nothing yet. Profile writes replace the whole document, so in cloud mode the card only appears
// after the server confirms there is no profile, plan or topic; offline it never appears.

const DISMISSED = 'reviewflow3_welcome_dismissed';
const WEEKDAY_OPTIONS = [30, 60, 90, 120, 180, 240];
const WEEKEND_OPTIONS = [0, 30, 60, 90, 120, 180, 240];

function useNeedsWelcome() {
  const { repo, mode } = useRepository();
  const state = useProfile();
  const schedules = useCollection('schedules');
  const topics = useCollection('topics');
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const looksEmpty = state !== undefined && !state.saved && schedules?.length === 0 && topics?.length === 0;
  const dismissed = (() => { try { return localStorage.getItem(DISMISSED) === '1'; } catch { return false; } })();

  useEffect(() => {
    if (!looksEmpty || dismissed) return;
    if (mode === 'local' || !repo.confirmed) { setConfirmed(true); return; }
    if (!navigator.onLine) { setConfirmed(false); return; }
    let alive = true;
    // Wait until these collections reflect the server, so an empty device cache cannot fool this check.
    void repo.confirmed(['profile', 'schedules', 'topics'])
      .then(() => Promise.all([repo.get('profile', 'me'), repo.list('schedules'), repo.list('topics')]))
      .then(([profile, plans, list]) => { if (alive) setConfirmed(!profile && plans.length === 0 && list.length === 0); })
      .catch(() => { if (alive) setConfirmed(false); });
    return () => { alive = false; };
  }, [looksEmpty, dismissed, mode, repo]);

  return looksEmpty && !dismissed && confirmed === true;
}

function MinutesSelect({ id, label, value, options, onChange }: { id: string; label: string; value: number; options: number[]; onChange: (v: number) => void }) {
  return (
    <div className="rf-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="rf-input" value={value} onChange={e => onChange(Number(e.target.value))}>
        {options.map(m => <option key={m} value={m}>{m === 0 ? 'Folga' : formatMinutes(m)}</option>)}
      </select>
    </div>
  );
}

export function WelcomeCard() {
  const show = useNeedsWelcome();
  const { repo } = useRepository();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [weekday, setWeekday] = useState(120);
  const [saturday, setSaturday] = useState(60);
  const [sunday, setSunday] = useState(0);

  if (!show || hidden) return null;

  const dismiss = () => { try { localStorage.setItem(DISMISSED, '1'); } catch { /* fine */ } setHidden(true); };
  const save = () => {
    const now = Date.now();
    const weeklyMinutes: WeeklyMinutes = [sunday, weekday, weekday, weekday, weekday, weekday, saturday];
    repo.put('profile', [{
      ...defaultProfile(now), weeklyMinutes,
      ...(examName.trim() ? { examName: examName.trim() } : {}),
      ...(examDate ? { examDate } : {}),
    }]);
  };
  const finish = (to?: string) => { save(); dismiss(); if (to) navigate(to); };

  return (
    <section className="rf-card rf-welcome rf-span-3" aria-labelledby="welcome-title">
      <div className="rf-card-head">
        <h2 id="welcome-title" className="rf-card-title">Bem-vindo ao ReviewFlow</h2>
        <span className="rf-muted rf-small">Passo {step + 1} de 3</span>
        <button type="button" className="rf-link-button" onClick={dismiss}>Agora não</button>
      </div>

      {step === 0 && (
        <div className="rf-welcome-step">
          <p>Para que você está estudando? Com a data da prova, o app mede o ritmo e aperta as revisões na reta final.</p>
          <div className="rf-field-row">
            <div className="rf-field">
              <label htmlFor="welcome-exam">Objetivo</label>
              <input id="welcome-exam" className="rf-input" value={examName} placeholder="Ex.: Residência 2027" onChange={e => setExamName(e.target.value)} />
            </div>
            <div className="rf-field">
              <label htmlFor="welcome-date">Data da prova (opcional)</label>
              <input id="welcome-date" className="rf-input" type="date" value={examDate} onChange={e => setExamDate(e.target.value)} />
            </div>
          </div>
          <Button variant="primary" icon="arrowRight" onClick={() => setStep(1)}>Continuar</Button>
        </div>
      )}

      {step === 1 && (
        <div className="rf-welcome-step">
          <p>Quanto tempo você tem por dia? Isso define quantas aulas cabem em cada dia e quando um dia fica cheio. Dá para ajustar depois em Ajustes.</p>
          <div className="rf-field-row rf-field-row-3">
            <MinutesSelect id="welcome-weekday" label="Segunda a sexta" value={weekday} options={WEEKDAY_OPTIONS} onChange={setWeekday} />
            <MinutesSelect id="welcome-saturday" label="Sábado" value={saturday} options={WEEKEND_OPTIONS} onChange={setSaturday} />
            <MinutesSelect id="welcome-sunday" label="Domingo" value={sunday} options={WEEKEND_OPTIONS} onChange={setSunday} />
          </div>
          <div className="rf-detail-actions">
            <Button variant="primary" icon="arrowRight" onClick={() => setStep(2)}>Continuar</Button>
            <Button onClick={() => setStep(0)}>Voltar</Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="rf-welcome-step">
          <p>Por onde começar?</p>
          <div className="rf-welcome-options">
            <button type="button" onClick={() => finish('/cronograma/prontos')}><Icon name="book" size={18} /><span><strong>Usar um pronto</strong><small>FAFIPA, Medcof, Estratégia, MedReview</small></span></button>
            <button type="button" onClick={() => finish('/cronograma/edital')}><Icon name="target" size={18} /><span><strong>Montar pelo edital</strong><small>Cole o conteúdo programático</small></span></button>
            <button type="button" onClick={() => finish('/cronograma')}><Icon name="list" size={18} /><span><strong>Importar ou montar do zero</strong><small>Arquivo .json ou aula a aula</small></span></button>
          </div>
          <div className="rf-detail-actions">
            <Button onClick={() => finish()}>Só salvar por enquanto</Button>
            <Button variant="ghost" onClick={() => setStep(1)}>Voltar</Button>
          </div>
        </div>
      )}
    </section>
  );
}
