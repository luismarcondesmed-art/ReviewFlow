import type { IconName } from './ui/Icon';

export const TABS: readonly { path: string; label: string; icon: IconName }[] = [
  { path: 'hoje', label: 'Hoje', icon: 'today' },
  { path: 'cronograma', label: 'Plano', icon: 'calendar' },
  { path: 'revisar', label: 'Revisões', icon: 'review' },
  { path: 'progresso', label: 'Progresso', icon: 'chart' },
];

/** Wide-screen sidebar: every section one click away. */
export const SIDEBAR: readonly { path: string; label: string; icon: IconName; end?: boolean }[] = [
  { path: 'hoje', label: 'Hoje', icon: 'today' },
  { path: 'cronograma', label: 'Plano de estudo', icon: 'calendar' },
  { path: 'revisar', label: 'Revisões', icon: 'review', end: true },
  { path: 'revisar/banco', label: 'Banco de estudo', icon: 'book' },
  { path: 'flashcards', label: 'Flashcards', icon: 'cards' },
  { path: 'caderno', label: 'Caderno de erros', icon: 'list' },
  { path: 'simulados', label: 'Simulados', icon: 'trophy' },
  { path: 'progresso', label: 'Progresso', icon: 'chart' },
];
