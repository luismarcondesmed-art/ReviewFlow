import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { RepositoryProvider } from './data/RepositoryProvider';
import { router } from './router';
import { applyAppearance } from './ui/appearance';
import { ToastProvider } from './ui/toast';
import './styles.css';

// Before the first paint, so the chosen theme and font never flash.
applyAppearance();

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
