import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReminderKind } from '../domain/reminders';
import { STREAK_TIME } from '../domain/reminders';
import { useRepository } from './data/RepositoryProvider';
import {
  disableReminders, enableReminders, pushPublicKey, pushSupport, reminderState, sendTest, subscribeReminders, updateReminders,
} from './data/reminders';
import { Row, Section } from './pages/prefs';
import { Button } from './ui/components';
import { useToast } from './ui/toast';

const TIMES = Array.from({ length: 36 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

const KINDS: { id: ReminderKind; label: string; hint: string }[] = [
  { id: 'reviews', label: 'Revisões do dia', hint: 'Temas e flashcards que vencem hoje ou estão atrasados.' },
  { id: 'lessons', label: 'Aulas atrasadas', hint: 'Aulas do plano que passaram da data.' },
  { id: 'streak', label: 'Sequência em risco', hint: `Só se você ainda não estudou no dia. Com horário antes das 18:00, chega à parte, às ${STREAK_TIME}.` },
];

const MESSAGES = {
  denied: 'As notificações estão bloqueadas para este site. Libere nas configurações do navegador e tente de novo.',
  'unknown-service': 'Este navegador usa um serviço de notificações que o ReviewFlow ainda não atende. Tente no Chrome, Edge, Firefox ou Safari.',
  failed: 'Não foi possível ativar os lembretes. Confira a conexão e tente de novo.',
  update: 'A mudança não foi salva. Confira a conexão e tente de novo.',
};

/** Undefined while unknown or not configured on the server: then nothing about reminders is shown. */
export function useReminders() {
  const state = useSyncExternalStore(subscribeReminders, reminderState);
  const [publicKey, setPublicKey] = useState<string>();
  useEffect(() => { void pushPublicKey().then(setPublicKey); }, []);
  return publicKey ? { state, publicKey } : undefined;
}

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="rf-switch">
      <input type="checkbox" role="switch" aria-label={label} aria-checked={checked} checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    </label>
  );
}

export function RemindersSection({ state, publicKey }: NonNullable<ReturnType<typeof useReminders>>) {
  const { repo, mode, uid } = useRepository();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const account = { mode, uid };
  const support = pushSupport();

  const run = async (action: () => Promise<string | undefined>) => {
    setBusy(true);
    setError(undefined);
    try { setError(await action()); } finally { setBusy(false); }
  };
  const toggle = (on: boolean) => {
    if (!on) return void run(async () => { await disableReminders(account, repo); return undefined; });
    // Started in the tap itself: browsers only show the permission question then.
    const result = enableReminders(account, repo, publicKey);
    void run(async () => {
      const r = await result;
      if (r === 'on') toast({ message: 'Lembretes ativados neste aparelho.' });
      return r === 'on' || r === 'dismissed' ? undefined : MESSAGES[r];
    });
  };
  const update = (patch: Parameters<typeof updateReminders>[2]) => void run(async () => (await updateReminders(account, publicKey, patch) ? undefined : MESSAGES.update));
  const test = () => void run(async () => {
    const r = await sendTest(account);
    if (r === 'sent') { toast({ message: 'Teste enviado. A notificação deve chegar em instantes.' }); return undefined; }
    if (r === 'too-soon') return 'Espere alguns segundos para enviar outro teste.';
    if (r === 'gone') return 'Este aparelho perdeu a inscrição. Desligue e ligue os lembretes de novo.';
    return 'O teste não foi enviado. Tente de novo em instantes.';
  });

  return (
    <Section id="lembretes" title="Lembretes" icon="bell" tint="var(--ring-3)"
      footer="Chegam mesmo com o app fechado, até 15 minutos depois do horário. Sem nada pendente, nenhum aviso é enviado. Vale só para este aparelho.">
      {support === 'ok' ? (
        <Row label="Avisar neste aparelho" hint="No máximo dois avisos por dia.">
          <Toggle label="Avisar neste aparelho" checked={state.on} disabled={busy} onChange={toggle} />
        </Row>
      ) : (
        <p className="rf-pref-note">
          {support === 'ios-install'
            ? 'No iPhone e no iPad, os lembretes só funcionam com o app instalado: no Safari, toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra o ReviewFlow pelo ícone.'
            : 'Este navegador não recebe notificações com o app fechado. Tente no Chrome, Edge, Firefox ou Safari atualizado.'}
        </p>
      )}
      {support === 'ok' && state.on && (
        <>
          <Row label="Horário" htmlFor="pref-reminder-time">
            <select id="pref-reminder-time" className="rf-pref-input rf-pref-time" value={state.time} disabled={busy} onChange={e => update({ time: e.target.value })}>
              {TIMES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </Row>
          {KINDS.map(k => {
            const checked = state.kinds.includes(k.id);
            return (
              <Row key={k.id} label={k.label} hint={k.hint}>
                {/* The last one stays on: to stop everything there is the switch above. */}
                <Toggle label={k.label} checked={checked} disabled={busy || (checked && state.kinds.length === 1)}
                  onChange={on => update({ kinds: KINDS.map(x => x.id).filter(id => (id === k.id ? on : state.kinds.includes(id))) })} />
              </Row>
            );
          })}
          <Row label="Testar" hint="Envia uma notificação agora.">
            <Button disabled={busy} onClick={test}>Enviar um teste</Button>
          </Row>
        </>
      )}
      {error && <p className="rf-pref-note rf-error" role="alert">{error}</p>}
    </Section>
  );
}
