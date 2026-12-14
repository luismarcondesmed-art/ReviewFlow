import { useEffect, useState, useSyncExternalStore } from 'react';

// The focus timer. It survives reloads and tab changes because only timestamps are stored (in
// localStorage: a small per-device value, not study data); elapsed time is always derived from them.

export interface TimerTarget {
  label: string;
  topicId?: string;
  lessonId?: string;
  subjectId?: string;
  kind: 'questions' | 'theory' | 'review' | 'free';
  /** Focus block length in minutes (25 or 50); undefined for an open-ended session. */
  blockMinutes?: number;
}
export interface RunningTimer extends TimerTarget {
  startedAt: number;
  /** Set while paused. */
  pausedAt?: number;
  /** Total time spent paused before the current pause, in ms. */
  pausedMs?: number;
}

const KEY = 'reviewflow3_timer';
const listeners = new Set<() => void>();

function read(): RunningTimer | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return value && typeof value.startedAt === 'number' && typeof value.label === 'string' ? value : null;
  } catch { return null; }
}

let current = typeof localStorage === 'undefined' ? null : read();

function write(value: RunningTimer | null) {
  current = value;
  try { if (value) localStorage.setItem(KEY, JSON.stringify(value)); else localStorage.removeItem(KEY); } catch { /* private mode: keep in memory */ }
  for (const l of listeners) l();
}

/** Milliseconds actually studied: wall time minus pauses (a running pause counts up to `now`). */
export function studiedMs(timer: RunningTimer, now = Date.now()) {
  const end = timer.pausedAt ?? now;
  return Math.max(0, end - timer.startedAt - (timer.pausedMs ?? 0));
}

/** Pause or resume. Resuming folds the pause into `pausedMs`. */
export function togglePause(timer: RunningTimer, now = Date.now()): RunningTimer {
  if (timer.pausedAt === undefined) return { ...timer, pausedAt: now };
  const { pausedAt, ...rest } = timer;
  return { ...rest, pausedMs: (timer.pausedMs ?? 0) + (now - pausedAt) };
}

/** Seconds left in the focus block (0 when it is over); undefined for an open-ended session. */
export function blockLeft(timer: RunningTimer, now = Date.now()) {
  if (!timer.blockMinutes) return undefined;
  return Math.max(0, Math.ceil((timer.blockMinutes * 60_000 - studiedMs(timer, now)) / 1000));
}

export const startTimer = (target: TimerTarget) => write({ ...target, startedAt: Date.now() });
export const pauseOrResume = () => { if (current) write(togglePause(current)); };

/** Stops the timer and returns what was running with the minutes studied (at least one). */
export function stopTimer() {
  const running = current;
  write(null);
  return running ? { ...running, minutes: Math.max(1, Math.round(studiedMs(running) / 60_000)) } : null;
}

export function useTimer() {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => current, () => null);
}

/** Seconds studied, ticking once a second while the timer runs (frozen while paused). */
export function useElapsed(timer: RunningTimer | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    if (timer.pausedAt !== undefined) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer]);
  return timer ? Math.floor(studiedMs(timer, now) / 1000) : 0;
}

export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

// Preferred focus block for new sessions: 0 = open-ended, 25 or 50 minutes. Per device.
const BLOCK_KEY = 'reviewflow3_focus_block';
export type BlockChoice = 0 | 25 | 50;
const blockListeners = new Set<() => void>();
function readBlock(): BlockChoice {
  try { const v = Number(localStorage.getItem(BLOCK_KEY)); return v === 25 || v === 50 ? v : 0; } catch { return 0; }
}
let block: BlockChoice = typeof localStorage === 'undefined' ? 0 : readBlock();
export function setBlockChoice(value: BlockChoice) {
  block = value;
  try { localStorage.setItem(BLOCK_KEY, String(value)); } catch { /* keep in memory */ }
  for (const l of blockListeners) l();
}
export function useBlockChoice() {
  return useSyncExternalStore(cb => { blockListeners.add(cb); return () => blockListeners.delete(cb); }, () => block, () => 0 as BlockChoice);
}
/** Starts a session using the preferred focus block. */
export const startFocus = (target: Omit<TimerTarget, 'blockMinutes'>) => startTimer({ ...target, ...(block ? { blockMinutes: block } : {}) });
/** "Mais um bloco": keeps counting and moves the end of the block one block further. */
export const extendBlock = () => {
  if (current?.blockMinutes) write({ ...current, blockMinutes: current.blockMinutes + (block || current.blockMinutes) });
};
