import { createBrowserRouter, Navigate } from 'react-router';
import { Shell } from './Shell';
import { CronogramaDetailPage, CronogramaPage } from './pages/CronogramaPage';
import { AgendaPage } from './pages/AgendaPage';
import { BancoPage } from './pages/BancoPage';
import { CadernoPage } from './pages/CadernoPage';
import { EditalPage } from './pages/EditalPage';
import { PresetsPage } from './pages/PresetsPage';
import { RevisarPage } from './pages/RevisarPage';
import { SimuladosPage } from './pages/SimuladosPage';
import { HojePage } from './pages/HojePage';
import { AjustesPage } from './pages/AjustesPage';
import { ProgressoPage } from './pages/placeholders';
import { VisualPage } from './pages/VisualPage';
import { DeckPage, FlashcardsPage, FlashStudyPage } from './pages/FlashcardsPage';

export const BASENAME = '/nova';


export const router = createBrowserRouter([
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to="/hoje" replace /> },
      { path: 'hoje', element: <HojePage /> },
      { path: 'cronograma', element: <CronogramaPage /> },
      { path: 'cronograma/prontos', element: <PresetsPage /> },
      { path: 'cronograma/edital', element: <EditalPage /> },
      { path: 'cronograma/agenda', element: <AgendaPage /> },
      { path: 'simulados', element: <SimuladosPage /> },
      { path: 'cronograma/:scheduleId', element: <CronogramaDetailPage /> },
      { path: 'revisar', element: <RevisarPage /> },
      { path: 'revisar/banco', element: <BancoPage /> },
      { path: 'caderno', element: <CadernoPage /> },
      { path: 'flashcards', element: <FlashcardsPage /> },
      { path: 'flashcards/estudar', element: <FlashStudyPage /> },
      { path: 'flashcards/:deckId', element: <DeckPage /> },
      { path: 'flashcards/:deckId/estudar', element: <FlashStudyPage /> },
      { path: 'progresso', element: <ProgressoPage /> },
      { path: 'ajustes', element: <AjustesPage /> },
      { path: 'visual', element: <VisualPage /> },
      { path: '*', element: <Navigate to="/hoje" replace /> },
    ],
  },
], { basename: BASENAME });
