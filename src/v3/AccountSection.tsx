import { type ChangeEvent, useEffect, useState } from 'react';
import { type Backup, buildBackup, countRows, parseBackup, planRestore, type RestorePlan } from '../domain/backup';
import { localDate } from '../domain/dates';
import { type AccountInfo, currentAccount, linkGoogle, signOutAccount, switchToGoogle, clearPendingSwitch, peekPendingSwitch } from './data/account';
import { readAll, restoreBackup, settle } from './data/backupIO';
import { firebaseConfig } from './data/firebaseConfig';
import { useRepository } from './data/RepositoryProvider';
import { InsetGroup } from './ui/apple';
import { Button } from './ui/components';
import { useToast } from './ui/toast';

// "Conta e dados" in Ajustes: Google login on top of the anonymous account, and a whole-account
// backup file (export, and a restore that only adds or updates).

const LAST_BACKUP_KEY = 'reviewflow3_last_backup';
const shortDate = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AccountSection() {
  const { mode } = useRepository();
  return (
    <InsetGroup id="conta-title" title="Conta e dados">
      <li className="rf-cell"><span>Armazenamento</span><span className="rf-cell-value">{mode === 'cloud' ? 'Nuvem, funciona offline' : 'Local, só nesta aba'}</span></li>
      {mode === 'cloud' && <AccountRow />}
      <BackupRows />
    </InsetGroup>
  );
}

type InUse = { credential: Parameters<typeof switchToGoogle>[0]; email?: string };

function AccountRow() {
  const { repo } = useRepository();
  const [info, setInfo] = useState<AccountInfo>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [inUse, setInUse] = useState<InUse | undefined>(peekPendingSwitch);
  const [confirmOut, setConfirmOut] = useState(false);

  useEffect(() => { currentAccount().then(setInfo, () => undefined); clearPendingSwitch(); }, []);
  useEffect(() => {
    if (inUse) document.getElementById('conta-title')?.scrollIntoView({ block: 'start' });
  }, [inUse]);

  const connect = async () => {
    setBusy(true);
    setError(undefined);
    const result = await linkGoogle();
    setBusy(false);
    if (result.kind === 'linked') setInfo(result.info);
    else if (result.kind === 'in-use') setInUse({ credential: result.credential, email: result.email });
    else if (result.kind === 'error') setError(result.message);
  };

  const enter = async (bring: boolean) => {
    if (!inUse) return;
    setBusy(true);
    try {
      const mine = bring ? await readAll(repo) : undefined;
      await switchToGoogle(inUse.credential);
      if (mine) {
        // The account changed (new uid): open a repository on it and merge this device's data in.
        const { createFirestoreRepository } = await import('../data/firestoreRepository');
        const next = await createFirestoreRepository(firebaseConfig());
        const result = await restoreBackup(next.repo, buildBackup(mine, Date.now()));
        await settle(result.synced);
      }
      location.reload();
    } catch (e) {
      console.error('[reviewflow3] switch account failed', e);
      setBusy(false);
      setError('Não foi possível entrar nessa conta. Seus dados deste aparelho continuam aqui.');
    }
  };

  const leave = async () => {
    setBusy(true);
    await signOutAccount();
    location.reload();
  };

  if (!info) return <li className="rf-cell"><span>Conta</span><span className="rf-cell-value">Carregando…</span></li>;

  if (inUse) {
    return (
      <li className="rf-cell rf-cell-column rf-account">
        <strong>{inUse.email ?? 'Essa conta Google'} já tem dados do ReviewFlow</strong>
        <p className="rf-cell-note">Ela foi usada em outro aparelho. Ao entrar, você passa a ver os dados dela. Os dados deste aparelho podem ir junto: nada é apagado, e quando o mesmo item existe nos dois, fica a versão editada por último.</p>
        <div className="rf-account-actions">
          <Button variant="primary" busy={busy} onClick={() => enter(true)}>Juntar e entrar</Button>
          <Button busy={busy} onClick={() => enter(false)}>Entrar sem os dados daqui</Button>
          <Button variant="ghost" disabled={busy} onClick={() => setInUse(undefined)}>Cancelar</Button>
        </div>
      </li>
    );
  }

  if (info.anonymous) {
    return (
      <li className="rf-cell rf-cell-column rf-account">
        <span className="rf-account-head"><span>Conta</span><span className="rf-cell-value">Anônima, só neste aparelho</span></span>
        <p className="rf-cell-note">Entre com Google para abrir seus dados em outros aparelhos e não perdê-los se limpar o navegador. Nada do que você já registrou se perde.</p>
        <div className="rf-account-actions"><Button variant="primary" busy={busy} onClick={connect}>Entrar com Google</Button></div>
        {error && <p className="rf-cell-note rf-error" role="alert">{error}</p>}
      </li>
    );
  }

  return (
    <li className="rf-cell rf-cell-column rf-account">
      <span className="rf-account-head"><span>Conta</span><span className="rf-cell-value">{info.email ?? info.name ?? 'Google'}</span></span>
      {confirmOut ? (
        <>
          <p className="rf-cell-note">Sair deste aparelho? Seus dados continuam na conta Google; aqui o app volta a uma conta anônima vazia.</p>
          <div className="rf-account-actions">
            <Button variant="danger" busy={busy} onClick={leave}>Sair</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirmOut(false)}>Cancelar</Button>
          </div>
        </>
      ) : (
        <div className="rf-account-actions"><Button variant="ghost" onClick={() => setConfirmOut(true)}>Sair desta conta</Button></div>
      )}
      {error && <p className="rf-cell-note rf-error" role="alert">{error}</p>}
    </li>
  );
}

function BackupRows() {
  const { repo } = useRepository();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(() => Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0);
  const [pending, setPending] = useState<{ backup: Backup; skipped: string[]; preview: RestorePlan }>();
  const [error, setError] = useState<string>();

  const exportAll = async () => {
    setBusy(true);
    try {
      const now = Date.now();
      const backup = buildBackup(await readAll(repo), now);
      download(`reviewflow-backup-${localDate(new Date(now))}.json`, JSON.stringify(backup, null, 1));
      localStorage.setItem(LAST_BACKUP_KEY, String(now));
      setLast(now);
      toast({ message: `Backup com ${countRows(backup.collections)} item(ns) baixado` });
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
      toast({ message: `Backup restaurado: ${result.added} novo(s), ${result.updated} atualizado(s)` });
      setPending(undefined);
    } finally { setBusy(false); }
  };

  return (
    <>
      <li className="rf-cell rf-cell-column rf-account">
        <span className="rf-account-head"><span>Backup</span><span className="rf-cell-value">{last ? `Último: ${shortDate(last)}` : 'Nenhum ainda'}</span></span>
        <p className="rf-cell-note">Um arquivo com tudo: planos, aulas, revisões, sessões, simulados, tarefas e ajustes. Restaurar só acrescenta e atualiza, nunca apaga.</p>
        <div className="rf-account-actions">
          <Button icon="upload" busy={busy} onClick={exportAll}>Exportar tudo</Button>
          <label className="rf-btn rf-btn-ghost rf-file-btn">
            Restaurar de um arquivo
            <input type="file" accept="application/json,.json" onChange={pick} disabled={busy} />
          </label>
        </div>
        {error && <p className="rf-cell-note rf-error" role="alert">{error}</p>}
      </li>
      {pending && (
        <li className="rf-cell rf-cell-column rf-account" aria-live="polite">
          <strong>Backup de {shortDate(pending.backup.exportedAt)}</strong>
          <p className="rf-cell-note rf-num">
            {pending.preview.added} item(ns) novo(s), {pending.preview.updated} mais recente(s) no arquivo, {pending.preview.kept} igual(is) ou mais novo(s) aqui (mantidos).
            {pending.skipped.length > 0 && ` Ignorados: ${pending.skipped.join('; ')}.`}
          </p>
          <div className="rf-account-actions">
            <Button variant="primary" busy={busy} disabled={pending.preview.added + pending.preview.updated === 0} onClick={restore}>Restaurar</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPending(undefined)}>Cancelar</Button>
          </div>
        </li>
      )}
    </>
  );
}
