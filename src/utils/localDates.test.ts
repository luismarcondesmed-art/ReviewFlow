import { afterEach, describe, expect, it, vi } from 'vitest';
import { filterDataByRange, toLocalDateStr } from './index';

// 23:30 in Brasília is already the next day in UTC: day boundaries must use local dates.
// Node reads TZ on every Date operation, so setting it here is enough for this file's worker.
process.env.TZ = 'America/Sao_Paulo';
afterEach(() => { vi.useRealTimers(); });

describe('local day boundaries at night in Brasília', () => {
  it('filterDataByRange keeps the last 7 local days', () => {
    // Fake only Date: faking timers too could stall unrelated async work.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T02:30:00Z')); // 09/12 23:30 local
    const data = [{ date: '2026-12-02' }, { date: '2026-12-01' }];
    expect(filterDataByRange(data, 'date', 'week').map(d => d.date)).toEqual(['2026-12-02']);
  });

  it('toLocalDateStr uses the local calendar day', () => {
    expect(toLocalDateStr(new Date('2026-12-10T02:30:00Z'))).toBe('2026-12-09');
  });
});
