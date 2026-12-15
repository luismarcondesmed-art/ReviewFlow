import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { RepositoryProvider } from './data/RepositoryProvider';
import { router } from './router';
import { applyAppearance } from './ui/appearance';
import { listenForInstall } from './ui/install';
import { ToastProvider } from './ui/toast';
import './styles.css';

// Before the first paint, so the chosen theme and font never flash.
applyAppearance();
listenForInstall();

// Offline support (built by vite.config.ts). Not in dev, where files change on every save.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/nova/sw.js', { scope: '/nova/' }); });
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
