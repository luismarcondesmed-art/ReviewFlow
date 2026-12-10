import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => { window.removeEventListener('online', onChange); window.removeEventListener('offline', onChange); };
};

/** Browser connectivity. Firestore keeps working offline and syncs when this turns true again. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
