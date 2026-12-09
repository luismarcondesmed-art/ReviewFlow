import { useEffect, useState } from 'react';
import { localDate } from '../../domain/dates';

/** Today's local date; updates at midnight and when the app comes back to the foreground. */
export function useToday() {
  const [today, setToday] = useState(localDate);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-arm the midnight timer each time the day changes.
  useEffect(() => {
    const refresh = () => setToday(localDate());
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const timer = setTimeout(refresh, nextMidnight.getTime() - now.getTime());
    document.addEventListener('visibilitychange', refresh);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [today]);
  return today;
}
