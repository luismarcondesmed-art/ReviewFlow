import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import { clock, useElapsed, useTimer } from './data/timer';
import { Icon } from './ui/Icon';

// Running-timer pill in the top bar (hidden on Hoje, where the big card shows it) and the
// "block finished" alert, which must work on any screen.

function useBlockAlert() {
  const timer = useTimer();
  const elapsed = useElapsed(timer);
  const left = timer?.blockMinutes ? Math.max(0, timer.blockMinutes * 60 - elapsed) : undefined;
  const over = left === 0;
  // One alert per block end (a block extended with "Mais um bloco" alerts again at its new end).
  const alerted = useRef<string | null>(null);
  const key = timer ? `${timer.startedAt}:${timer.blockMinutes}` : null;
  useEffect(() => {
    if (!timer || !over || alerted.current === key) return;
    alerted.current = key;
    navigator.vibrate?.(200);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Bloco de foco concluído', { body: `${timer.label}: hora de uma pausa ou de registrar.` });
    }
  }, [timer, over, key]);
  // The tab title says the block is over until the timer is stopped or extended.
  useEffect(() => {
    if (!over) return;
    const title = document.title;
    document.title = 'Bloco concluído · ReviewFlow';
    return () => { document.title = title; };
  }, [over]);
  return left;
}

export function TimerPill() {
  const timer = useTimer();
  const left = useBlockAlert();
  const elapsed = useElapsed(timer);
  const { pathname } = useLocation();
  if (!timer || pathname.startsWith('/hoje')) return null;
  const paused = timer.pausedAt !== undefined;
  const shown = left !== undefined ? left : elapsed;
  return (
    <NavLink to="/hoje" className="rf-timer-pill" data-paused={paused || undefined} data-over={left === 0 || undefined} aria-label={`${paused ? 'Pausado' : 'Estudando'}: ${timer.label}, ${clock(shown)}${left !== undefined ? ' restantes' : ''}. Abrir Hoje`}>
      <Icon name={left === 0 ? 'check' : 'clock'} size={14} />
      <span className="rf-num">{left === 0 ? 'Bloco concluído' : clock(shown)}</span>
    </NavLink>
  );
}
