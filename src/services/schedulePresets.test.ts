import { describe, expect, it } from 'vitest';
import { loadSchedulePreset, presetCode, type SchedulePresetCode } from './schedulePresets';

describe('schedule presets', () => {
  it('maps saved schedule codes like the 2.0 view did', () => {
    expect(presetCode(undefined)).toBe('FAFIPA');
    expect(presetCode('MEDCOF')).toBe('MEDCOF');
    expect(presetCode('MEDREVIEW')).toBe('MEDREVIEW');
    expect(presetCode('ESTRATEGIA')).toBe('ESTRATEGIA');
    expect(presetCode('OUTRO')).toBe('ESTRATEGIA');
  });

  it.each<SchedulePresetCode>(['FAFIPA', 'MEDREVIEW', 'MEDCOF', 'ESTRATEGIA'])('loads %s on demand with unique lesson ids', async code => {
    const items = await loadSchedulePreset(code);
    expect(items.length).toBeGreaterThan(0);
    expect(new Set(items.map(item => item.id)).size).toBe(items.length);
  });
});
