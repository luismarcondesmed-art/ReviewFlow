import type { OAuthCredential } from 'firebase/auth';
import { FIREBASE_APP_NAME } from '../../data/firestoreRepository';

// Account actions for the cloud mode. Every device starts on an anonymous account; "Entrar com
// Google" links Google to that same account (same uid, so no data moves). When the Google account
// already exists (used on another device), linking fails with credential-already-in-use and the
// caller decides whether to bring this device's data along before switching.

export interface AccountInfo { uid: string; anonymous: boolean; email?: string; name?: string }

export type LinkResult =
  | { kind: 'linked'; info: AccountInfo }
  | { kind: 'in-use'; credential: OAuthCredential; email?: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string };

type AuthModule = typeof import('firebase/auth');
let ready: { auth: ReturnType<AuthModule['getAuth']>; mod: AuthModule } | undefined;

async function firebaseAuth() {
  if (ready) return ready;
  const [{ getApps }, mod] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  const app = getApps().find(a => a.name === FIREBASE_APP_NAME);
  if (!app) throw new Error('Firebase não iniciado.');
  ready = { auth: mod.getAuth(app), mod };
  return ready;
}

/** Loads the auth module ahead of the click (the account menu and the Hoje shortcut call it on mount). */
export const prepareAuth = () => firebaseAuth().then(() => undefined);

const infoOf = (user: { uid: string; isAnonymous: boolean; email: string | null; displayName: string | null }): AccountInfo => ({
  uid: user.uid, anonymous: user.isAnonymous, email: user.email ?? undefined, name: user.displayName ?? undefined,
});

export async function currentAccount(): Promise<AccountInfo | undefined> {
  const { auth } = await firebaseAuth();
  return auth.currentUser ? infoOf(auth.currentUser) : undefined;
}

const code = (error: unknown) => (error as { code?: string } | null)?.code ?? '';

export function authMessage(error: unknown) {
  switch (code(error)) {
    case 'auth/popup-blocked': return 'O navegador bloqueou a janela do Google. Toque em “Entrar com Google” de novo; se continuar, permita pop-ups para este site.';
    case 'auth/network-request-failed': return 'Sem conexão. Entrar com Google precisa de internet.';
    case 'auth/operation-not-allowed': return 'O login com Google não está ativado no Firebase (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain': return 'Este endereço não está autorizado no Firebase (Authentication → Settings → Authorized domains).';
    default: return 'Não foi possível entrar com Google. Tente de novo.';
  }
}

const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

/**
 * Opens the Google window. Browsers (Safari, Chrome on phones) only allow a popup opened in the same
 * task as the tap: any await before linkWithPopup turns it into a blocked popup. So, once prepareAuth
 * has run, this calls linkWithPopup synchronously and only awaits afterwards.
 */
export function linkGoogle(): Promise<LinkResult> {
  if (!ready) return firebaseAuth().then(linkGoogleNow, error => ({ kind: 'error', message: authMessage(error) }));
  return linkGoogleNow(ready);
}

async function linkGoogleNow({ auth, mod }: NonNullable<typeof ready>): Promise<LinkResult> {
  const user = auth.currentUser;
  if (!user) return { kind: 'error', message: 'Conta não carregada. Recarregue a página.' };
  const provider = new mod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    // No await may come before this line (see above).
    const result = await mod.linkWithPopup(user, provider);
    return { kind: 'linked', info: infoOf(result.user) };
  } catch (error) {
    if (CANCELLED.has(code(error))) return { kind: 'cancelled' };
    if (code(error) === 'auth/credential-already-in-use' || code(error) === 'auth/email-already-in-use') {
      const credential = mod.GoogleAuthProvider.credentialFromError(error as never);
      const email = (error as { customData?: { email?: string } }).customData?.email;
      if (credential) return { kind: 'in-use', credential, email };
    }
    console.error('[reviewflow3] link google failed', error);
    return { kind: 'error', message: authMessage(error) };
  }
}

/** Signs this device into the existing Google account (another uid). */
export async function switchToGoogle(credential: OAuthCredential) {
  const { auth, mod } = await firebaseAuth();
  return infoOf((await mod.signInWithCredential(auth, credential)).user);
}

/** Leaves the account on this device; on reload the app starts a new, empty anonymous account. */
export async function signOutAccount() {
  const { auth, mod } = await firebaseAuth();
  await mod.signOut(auth);
}

// A Google account found "in use" outside Ajustes (the shortcut on Hoje) is handed to the account
// section, which asks whether to bring this device's data along.
let pendingSwitch: { credential: OAuthCredential; email?: string } | undefined;
export const setPendingSwitch = (value: typeof pendingSwitch) => { pendingSwitch = value; };
// Read without clearing (state initialisers may run twice in development); clear once mounted.
export const peekPendingSwitch = () => pendingSwitch;
export const clearPendingSwitch = () => { pendingSwitch = undefined; };
