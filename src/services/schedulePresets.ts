import { useEffect, useState } from 'react';
import type { ScheduleItem } from '../types';

export type SchedulePresetCode = 'FAFIPA' | 'MEDREVIEW' | 'MEDCOF' | 'ESTRATEGIA';

// Each preset is large static data, so it is fetched only when its schedule is opened.
const loaders: Record<SchedulePresetCode, () => Promise<ScheduleItem[]>> = {
  FAFIPA: () => import('./fafipaSchedule').then(m => m.FAFIPA_SCHEDULE),
  MEDREVIEW: () => import('./medreviewSchedule').then(m => m.MEDREVIEW_SCHEDULE),
  MEDCOF: () => import('./medcofSchedule').then(m => m.MEDCOF_SCHEDULE),
  ESTRATEGIA: () => import('./estrategiaSchedule').then(m => m.ESTRATEGIA_SCHEDULE),
};

export function presetCode(code: string | undefined): SchedulePresetCode {
  if (code === 'FAFIPA' || code === 'MEDREVIEW' || code === 'MEDCOF') return code;
  return code ? 'ESTRATEGIA' : 'FAFIPA';
}

export function loadSchedulePreset(code: SchedulePresetCode) {
  return loaders[code]();
}

export function useSchedulePreset(code: SchedulePresetCode) {
  const [state, setState] = useState<{ code: SchedulePresetCode; items: ScheduleItem[] } | { code: SchedulePresetCode; error: Error } | null>(null);
  useEffect(() => {
    let active = true;
    loadSchedulePreset(code).then(
      items => { if (active) setState({ code, items }); },
      error => { if (active) setState({ code, error: error instanceof Error ? error : new Error(String(error)) }); },
    );
    return () => { active = false; };
  }, [code]);
  const current = state?.code === code ? state : null;
  return {
    items: current && 'items' in current ? current.items : null,
    error: current && 'error' in current ? current.error : null,
  };
}
