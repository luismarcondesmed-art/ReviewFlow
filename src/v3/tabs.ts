import type { IconName } from './ui/Icon';

/** `also`: screens without a tab of their own on phones, where they light up the tab they belong to. */
export const TABS: readonly { path: string; label: string; icon: IconName; also?: readonly string[] }[] = [
  { path: 'hoje', label: 'Hoje', icon: 'today' },
  { path: 'cronograma', label: 'Plano', icon: 'calendar' },
  { path: 'revisar', label: 'Revisões', icon: 'review', also: ['flashcards', 'caderno'] },
  { path: 'progresso', label: 'Progresso', icon: 'chart', also: ['simulados', 'materia'] },
];

/** Whether the address belongs to a tab. */
export const inTab = (tab: (typeof TABS)[number], pathname: string) => [tab.path, ...(tab.also ?? [])].includes(pathname.split('/')[1] ?? '');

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
