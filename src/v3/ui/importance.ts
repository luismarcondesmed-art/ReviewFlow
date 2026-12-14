import type { SchedulePriority } from '../../domain/schedule/format';

export const IMPORTANCE: { id: SchedulePriority; label: string }[] = [
  { id: 'essential', label: 'Essencial' }, { id: 'high', label: 'Alta' }, { id: 'medium', label: 'Média' },
  { id: 'low', label: 'Baixa' }, { id: 'optional', label: 'Opcional' },
];
