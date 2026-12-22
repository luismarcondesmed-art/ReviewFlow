import { createBrowserRouter, Navigate } from 'react-router';
import { Shell } from './Shell';
import { HojePage } from './pages/HojePage';

export const BASENAME = '/';

// Hoje is where the app opens, so it ships with the entry. Every other page is its own chunk, loaded when
// the route is first visited (the router keeps the current page on screen meanwhile) and fetched ahead of
// time once the app is idle (prefetchPages). The service worker caches all of them.
const pages = {
  cronograma: () => import('./pages/CronogramaPage'),
  presets: () => import('./pages/PresetsPage'),
  edital: () => import('./pages/EditalPage'),
  agenda: () => import('./pages/AgendaPage'),
  simulados: () => import('./pages/SimuladosPage'),
  revisar: () => import('./pages/RevisarPage'),
  banco: () => import('./pages/BancoPage'),
  caderno: () => import('./pages/CadernoPage'),
  flashcards: () => import('./pages/FlashcardsPage'),
  materia: () => import('./pages/MateriaPage'),
  progresso: () => import('./pages/ProgressoPage'),
  ajustes: () => import('./pages/AjustesPage'),
  visual: () => import('./pages/VisualPage'),
};

const RELOAD_KEY = 'rf-chunk-reload';

/**
 * `lazy` for a route whose component is the named export `name` of a page module. A page left open
 * across a deploy can ask for a chunk the server no longer has: reload once to get the new version
 * (at most every 30 s, so an offline device without the file shows the error instead of looping).
 */
function page<M>(load: () => Promise<M>, name: keyof M) {
  return {
    Component: async () => {
      try {
        return (await load())[name] as React.ComponentType;
      } catch (error) {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
        if (Date.now() - last < 30_000) throw error;
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        location.reload();
        return new Promise<never>(() => undefined);
      }
    },
  };
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Shell />,
    // Shown only while the first lazy page of a cold start loads (opening a link to Revisar, say).
    hydrateFallbackElement: <div className="rf-center" role="status" aria-label="Carregando" />,
    children: [
      { index: true, element: <Navigate to="/hoje" replace /> },
      { path: 'hoje', element: <HojePage /> },
      { path: 'cronograma', lazy: page(pages.cronograma, 'CronogramaPage') },
      { path: 'cronograma/prontos', lazy: page(pages.presets, 'PresetsPage') },
      { path: 'cronograma/edital', lazy: page(pages.edital, 'EditalPage') },
      { path: 'cronograma/agenda', lazy: page(pages.agenda, 'AgendaPage') },
      { path: 'simulados', lazy: page(pages.simulados, 'SimuladosPage') },
      { path: 'cronograma/:scheduleId', lazy: page(pages.cronograma, 'CronogramaDetailPage') },
      { path: 'revisar', lazy: page(pages.revisar, 'RevisarPage') },
      { path: 'revisar/banco', lazy: page(pages.banco, 'BancoPage') },
      { path: 'caderno', lazy: page(pages.caderno, 'CadernoPage') },
      { path: 'flashcards', lazy: page(pages.flashcards, 'FlashcardsPage') },
      { path: 'flashcards/estudar', lazy: page(pages.flashcards, 'FlashStudyPage') },
      { path: 'flashcards/:deckId', lazy: page(pages.flashcards, 'DeckPage') },
      { path: 'flashcards/:deckId/estudar', lazy: page(pages.flashcards, 'FlashStudyPage') },
      { path: 'materia/:subjectId', lazy: page(pages.materia, 'MateriaPage') },
      { path: 'progresso', lazy: page(pages.progresso, 'ProgressoPage') },
      { path: 'ajustes', lazy: page(pages.ajustes, 'AjustesPage') },
      { path: 'visual', lazy: page(pages.visual, 'VisualPage') },
      { path: '*', element: <Navigate to="/hoje" replace /> },
    ],
  },
], { basename: BASENAME });

/**
 * Fetches every page's code in the background once the first screen is up (~60 KB gzip in all). Besides
 * instant tab switches, a loaded page keeps working in this tab even after a deploy removes its file.
 */
export function prefetchPages() {
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500));
  idle(() => {
    for (const load of Object.values(pages)) void load().catch(() => undefined);
  });
}
