import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { RepositoryProvider } from './data/RepositoryProvider';
import { prefetchPages, router } from './router';
import { applyAppearance } from './ui/appearance';
import { listenForInstall } from './ui/install';
import { ToastProvider } from './ui/toast';
import './styles.css';

// Before the first paint, so the chosen theme and font never flash.
applyAppearance();
listenForInstall();

// Offline support (built by vite.config.ts). Not in dev, where files change on every save.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' });
    // The preview used to live under /nova with its own worker; drop it so it cannot serve the old page.
    void navigator.serviceWorker.getRegistrations().then(list => {
      for (const reg of list) if (new URL(reg.scope).pathname.startsWith('/nova')) void reg.unregister();
    });
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

createRoot(root).render(
  <StrictMode>
    <RepositoryProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </RepositoryProvider>
  </StrictMode>,
);

prefetchPages();
