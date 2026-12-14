import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { type AccountInfo, currentAccount, linkGoogle, setPendingSwitch } from './data/account';
import { useRepository } from './data/RepositoryProvider';
import { useCollection } from './data/useCollection';
import { useProfile } from './data/useProfile';
import { Button } from './ui/components';
import { Icon } from './ui/Icon';
import { useToast } from './ui/toast';

// Shortcut on Hoje for "Entrar com Google": shown in cloud mode while the account is anonymous and
// already holds something worth keeping (never together with the first-run welcome).

const DISMISSED = 'reviewflow3_google_nudge_dismissed';
const isDismissed = () => { try { return localStorage.getItem(DISMISSED) === '1'; } catch { return false; } };

export function GoogleNudge() {
  const { mode } = useRepository();
  const state = useProfile();
  const schedules = useCollection('schedules');
  const topics = useCollection('topics');
  const navigate = useNavigate();
  const toast = useToast();
  const [account, setAccount] = useState<AccountInfo>();
  const [hidden, setHidden] = useState(isDismissed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (mode === 'cloud') currentAccount().then(setAccount, () => undefined);
  }, [mode]);

  const hasData = Boolean(state?.saved) || (schedules?.length ?? 0) > 0 || (topics?.length ?? 0) > 0;
  if (mode !== 'cloud' || hidden || !account?.anonymous || !hasData) return null;

  const connect = async () => {
    setBusy(true);
    setError(undefined);
    const result = await linkGoogle();
    setBusy(false);
    if (result.kind === 'linked') {
      setAccount(result.info);
      toast({ message: `Conta ligada a ${result.info.email ?? 'Google'}` });
    } else if (result.kind === 'in-use') {
      setPendingSwitch({ credential: result.credential, email: result.email });
      navigate('/ajustes');
    } else if (result.kind === 'error') setError(result.message);
  };

  const dismiss = () => {
    try { localStorage.setItem(DISMISSED, '1'); } catch { /* private mode: hide for this visit only */ }
    setHidden(true);
  };

  return (
    <section className="rf-card rf-span-2 rf-google-nudge" aria-labelledby="google-nudge-title">
      <span className="rf-google-nudge-icon" aria-hidden="true"><Icon name="cloud" size={20} /></span>
      <div className="rf-google-nudge-body">
        <h2 id="google-nudge-title">Guarde seus dados na sua conta Google</h2>
        <p>Hoje eles ficam só neste aparelho. Entrando com Google, você abre o ReviewFlow em outros aparelhos e não perde nada se limpar o navegador.</p>
        {error && <p className="rf-error" role="alert">{error}</p>}
        <div className="rf-account-actions">
          <Button variant="primary" busy={busy} onClick={connect}>Entrar com Google</Button>
          <Button variant="ghost" disabled={busy} onClick={dismiss}>Agora não</Button>
        </div>
      </div>
    </section>
  );
}
