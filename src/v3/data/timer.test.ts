import { describe, expect, it } from 'vitest';
import { blockLeft, type RunningTimer, studiedMs, togglePause } from './timer';

const MIN = 60_000;
const base: RunningTimer = { label: 'Crase', kind: 'questions', startedAt: 0 };

describe('focus timer', () => {
  it('does not count paused time', () => {
    const paused = togglePause(base, 10 * MIN);
    expect(studiedMs(paused, 30 * MIN)).toBe(10 * MIN);
    const resumed = togglePause(paused, 15 * MIN);
    expect(resumed.pausedAt).toBeUndefined();
    expect(studiedMs(resumed, 20 * MIN)).toBe(15 * MIN);
    const again = togglePause(togglePause(resumed, 22 * MIN), 25 * MIN);
    expect(studiedMs(again, 30 * MIN)).toBe(22 * MIN);
  });

  it('counts a focus block down from studied time', () => {
    const block = { ...base, blockMinutes: 25 };
    expect(blockLeft(base, 5 * MIN)).toBeUndefined();
    expect(blockLeft(block, 5 * MIN)).toBe(20 * 60);
    expect(blockLeft(togglePause(block, 5 * MIN), 50 * MIN)).toBe(20 * 60);
    expect(blockLeft(block, 40 * MIN)).toBe(0);
  });
});
