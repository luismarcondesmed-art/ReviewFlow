import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { RepositoryProvider } from './data/RepositoryProvider';
import { router } from './router';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

createRoot(root).render(
  <StrictMode>
    <RepositoryProvider>
      <RouterProvider router={router} />
    </RepositoryProvider>
  </StrictMode>,
);
