import type { FirebaseOptions } from 'firebase/app';

// Written as full `import.meta.env.X` expressions so vite.config.ts `define` can replace them.
export function firebaseConfig(): FirebaseOptions {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
}

/** VITE_RF3_LOCAL=true forces the in-memory store (end-to-end tests). */
export const hasFirebaseConfig = () => {
  if (import.meta.env.VITE_RF3_LOCAL === 'true') return false;
  const config = firebaseConfig();
  return Boolean(config.apiKey && config.projectId);
};
