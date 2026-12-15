import { useSyncExternalStore } from 'react';

// "Instalar o app": Chromium browsers fire beforeinstallprompt when the 3.0 manifest and service worker
// qualify. The event is kept so a button can open the browser's own install dialog later.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as InstallPromptEvent; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** True while the browser offers installation (not installed yet, criteria met). */
export const useCanInstall = () => useSyncExternalStore(subscribe, () => deferred !== null, () => false);

export async function promptInstall() {
  const event = deferred;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  deferred = null;
  notify();
  return outcome === 'accepted';
}

/** Running as an installed app (own window), where install hints make no sense. */
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
