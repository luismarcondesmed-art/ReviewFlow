import { promptInstall, useCanInstall } from './ui/install';
import { type ChangeEvent, useEffect, useId, useRef, useState } from 'react';
import { type Backup, buildBackup, countRows, parseBackup, planRestore, type RestorePlan } from '../domain/backup';
import { localDate } from '../domain/dates';
import { releaseReminders } from './data/reminders';
import { type AccountInfo, clearPendingSwitch, currentAccount, linkGoogle, peekPendingSwitch, signOutAccount, switchToGoogle } from './data/account';
import { clearBoot } from '../data/syncedRepository';
import { readAll, restoreBackup, settle } from './data/backupIO';
import { firebaseConfig } from './data/firebaseConfig';
import { useRepository } from './data/RepositoryProvider';
import { Button, plural } from './ui/components';
import { Icon } from './ui/Icon';
import { useToast } from './ui/toast';

// "Conta e dados": a dropdown in the sidebar (and an icon in the phone navbar) with the Google login
// on top of the anonymous account and the whole-account backup (export, and a restore that only adds
// or updates).

const LAST_BACKUP_KEY = 'reviewflow3_last_backup';
const OPEN_EVENT = 'reviewflow3:account-menu';
const shortDate = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');

/** Opens the menu from elsewhere (the Google shortcut on Hoje). */
export const openAccountMenu = () => window.dispatchEvent(new Event(OPEN_EVENT));

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function useAccount() {
  const { mode } = useRepository();
  const [info, setInfo] = useState<AccountInfo>();
  useEffect(() => { if (mode === 'cloud') currentAccount().then(setInfo, () => undefined); }, [mode]);
  return { mode, info, setInfo };
}

/** `place`: "sidebar" opens upward from the sidebar foot; "navbar" is the phone icon button. */
export function AccountMenu({ place }: { place: 'sidebar' | 'navbar' }) {
  const { mode, info, setInfo } = useAccount();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const status = mode === 'local' ? 'Local, só nesta aba' : !info ? 'Nuvem' : info.anonymous ? 'Anônima, só neste aparelho' : info.email ?? info.name ?? 'Google';

  useEffect(() => {
    const show = () => { if (root.current?.offsetParent) setOpen(true); };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className={`rf-account-menu rf-account-menu-${place}`} ref={root}>
      <button
        type="button" className={place === 'navbar' ? 'rf-glass-circle' : 'rf-account-trigger'}
        aria-expanded={open} aria-controls={panelId} aria-label={place === 'navbar' ? 'Conta e dados' : undefined}
        onClick={() => setOpen(!open)}
      >
        <Icon name="cloud" size={place === 'navbar' ? 20 : 19} />
        {place === 'sidebar' && <span className="rf-account-trigger-text"><span>Conta e dados</span><small>{status}</small></span>}
      </button>
      {open && (
        <div className="rf-account-panel" id={panelId} role="dialog" aria-label="Conta e dados">
          <p className="rf-account-status"><Icon name={mode === 'local' ? 'cloudOff' : 'cloud'} size={15} /> {status}</p>
          {mode === 'cloud' && info && <AccountActions info={info} onChange={setInfo} />}
          <BackupActions />
          <InstallAction />
        </div>
      )}
    </div>
  );
}

type InUse = { credential: Parameters<typeof switchToGoogle>[0]; email?: string };

function AccountActions({ info, onChange }: { info: AccountInfo; onChange: (info: AccountInfo) => void }) {
  const { repo, mode, uid } = useRepository();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [inUse, setInUse] = useState<InUse | undefined>(peekPendingSwitch);
  const [confirmOut, setConfirmOut] = useState(false);
  useEffect(() => { clearPendingSwitch(); }, []);

  const connect = async () => {
    setBusy(true);
    setError(undefined);
    const result = await linkGoogle();
    setBusy(false);
    if (result.kind === 'linked') onChange(result.info);
    else if (result.kind === 'in-use') setInUse({ credential: result.credential, email: result.email });
    else if (result.kind === 'error') setError(result.message);
  };

  const enter = async (bring: boolean) => {
    if (!inUse) return;
    setBusy(true);
    try {
      const mine = bring ? await readAll(repo) : undefined;
      // The old account must not keep reminding this device; it is registered again on the next opening.
      await releaseReminders({ mode, uid }, true);
      await switchToGoogle(inUse.credential);
      if (mine) {
        // The account changed (new uid): open a repository on it and merge this device's data in.
        const { createFirestoreRepository } = await import('../data/firestoreRepository');
        const next = await createFirestoreRepository(firebaseConfig());
        await settle((await restoreBackup(next.repo, buildBackup(mine, Date.now()))).synced);
      }
      // The snapshot on this device belongs to the old account.
      clearBoot();
      location.reload();
    } catch (e) {
      console.error('[reviewflow3] switch account failed', e);
      setBusy(false);
      setError('Não foi possível entrar nessa conta. Seus dados deste aparelho continuam aqui.');
    }
  };

  const leave = async () => {
    setBusy(true);
    await releaseReminders({ mode, uid }, false);
    await signOutAccount();
    clearBoot();
    location.reload();
  };

  return (
    <div className="rf-account-block">
      {inUse ? (
        <>
          <p className="rf-account-ask">{inUse.email ?? 'Essa conta Google'} já tem dados de outro aparelho. Trazer os daqui junto? Nada é apagado.</p>
          <div className="rf-account-actions">
            <Button variant="primary" busy={busy} onClick={() => enter(true)}>Juntar e entrar</Button>
            <Button busy={busy} onClick={() => enter(false)}>Só entrar</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setInUse(undefined)}>Cancelar</Button>
          </div>
        </>
      ) : info.anonymous ? (
        <Button variant="primary" busy={busy} onClick={connect}>Entrar com Google</Button>
      ) : confirmOut ? (
        <>
          <p className="rf-account-ask">Sair deste aparelho? Os dados ficam na conta Google.</p>
          <div className="rf-account-actions">
            <Button variant="danger" busy={busy} onClick={leave}>Sair</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirmOut(false)}>Cancelar</Button>
          </div>
        </>
      ) : (
        <Button variant="ghost" onClick={() => setConfirmOut(true)}>Sair desta conta</Button>
      )}
      {error && <p className="rf-account-ask rf-error" role="alert">{error}</p>}
    </div>
  );
}

/** Shown only while the browser offers to install the 3.0 as an app. */
function InstallAction() {
  const canInstall = useCanInstall();
  if (!canInstall) return null;
  return (
    <div className="rf-account-block">
      <p className="rf-account-label">App <small>· abre sem internet</small></p>
      <Button variant="secondary" icon="download" onClick={() => void promptInstall()}>Instalar no aparelho</Button>
    </div>
  );
}

function BackupActions() {
  const { repo } = useRepository();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(() => { try { return Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0; } catch { return 0; } });
  const [pending, setPending] = useState<{ backup: Backup; skipped: string[]; preview: RestorePlan }>();
  const [error, setError] = useState<string>();

  const exportAll = async () => {
    setBusy(true);
    try {
      const now = Date.now();
      const backup = buildBackup(await readAll(repo), now);
      download(`reviewflow-backup-${localDate(new Date(now))}.json`, JSON.stringify(backup, null, 1));
      try { localStorage.setItem(LAST_BACKUP_KEY, String(now)); } catch { /* reminder just shows again */ }
      setLast(now);
      toast({ message: `Backup com ${plural(countRows(backup.collections), 'item', 'itens')} baixado` });
    } finally { setBusy(false); }
  };

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(undefined);
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) { setError(parsed.error); return; }
    setPending({ backup: parsed.backup, skipped: parsed.skipped, preview: planRestore(parsed.backup, await readAll(repo)) });
  };

  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const result = await restoreBackup(repo, pending.backup);
      toast({ message: `Backup restaurado: ${plural(result.added, 'novo', 'novos')}, ${plural(result.updated, 'atualizado', 'atualizados')}` });
      setPending(undefined);
    } finally { setBusy(false); }
  };

  return (
    <div className="rf-account-block">
      <p className="rf-account-label">Backup{last ? <small> · último em {shortDate(last)}</small> : null}</p>
      <div className="rf-account-actions">
        <Button icon="upload" busy={busy} onClick={exportAll}>Exportar tudo</Button>
        <label className="rf-btn rf-btn-ghost rf-file-btn">
          Restaurar
          <input type="file" accept="application/json,.json" onChange={pick} disabled={busy} aria-label="Restaurar de um arquivo" />
        </label>
      </div>
      {error && <p className="rf-account-ask rf-error" role="alert">{error}</p>}
      {pending && (
        <div className="rf-account-restore" aria-live="polite">
          <p className="rf-account-ask rf-num">
            Backup de {shortDate(pending.backup.exportedAt)}: {plural(pending.preview.added, 'item novo', 'itens novos')}, {plural(pending.preview.updated, 'atualizado', 'atualizados')}, {plural(pending.preview.kept, 'mantido', 'mantidos')}.
            {pending.skipped.length > 0 && ` Ignorados: ${pending.skipped.join('; ')}.`}
          </p>
          <div className="rf-account-actions">
            <Button variant="primary" busy={busy} disabled={pending.preview.added + pending.preview.updated === 0} onClick={restore}>Restaurar</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPending(undefined)}>Cancelar</Button>
          </div>
        </div>
      )}
    </div>
  );
}
