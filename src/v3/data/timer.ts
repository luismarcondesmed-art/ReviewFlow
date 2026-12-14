import { useEffect, useState, useSyncExternalStore } from 'react';

// The focus timer. It survives reloads and tab changes because only the start time is stored (in
// localStorage: a small per-device value, not study data); elapsed time is always derived from it.

export interface TimerTarget { label: string; topicId?: string; lessonId?: string; subjectId?: string; kind: 'questions' | 'theory' | 'review' }
export interface RunningTimer extends TimerTarget { startedAt: number }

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

export const startTimer = (target: TimerTarget) => write({ ...target, startedAt: Date.now() });

/** Stops the timer and returns what was running with the minutes elapsed (at least one). */
export function stopTimer() {
  const running = current;
  write(null);
  return running ? { ...running, minutes: Math.max(1, Math.round((Date.now() - running.startedAt) / 60_000)) } : null;
}

export function useTimer() {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => current, () => null);
}

/** Seconds elapsed, ticking once a second while the timer runs. */
export function useElapsed(timer: RunningTimer | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer]);
  return timer ? Math.max(0, Math.floor((now - timer.startedAt) / 1000)) : 0;
}

export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};
