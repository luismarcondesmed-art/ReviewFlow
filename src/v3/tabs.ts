import type { IconName } from './ui/Icon';

export const TABS: readonly { path: string; label: string; icon: IconName }[] = [
  { path: 'hoje', label: 'Hoje', icon: 'today' },
  { path: 'cronograma', label: 'Cronograma', icon: 'calendar' },
  { path: 'revisar', label: 'Revisar', icon: 'review' },
  { path: 'progresso', label: 'Progresso', icon: 'chart' },
];
