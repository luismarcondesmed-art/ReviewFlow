import { useSearchParams } from 'react-router';

/**
 * A filter kept in the address (`?materia=…`), so other screens can link to it and "back" returns to it.
 * Changing it replaces the history entry and keeps the scroll position.
 */
export function useParam(name: string): [string, (value: string) => void] {
  const [params, setParams] = useSearchParams();
  const set = (value: string) => setParams(prev => {
    const next = new URLSearchParams(prev);
    if (value) next.set(name, value); else next.delete(name);
    return next;
  }, { replace: true, preventScrollReset: true });
  return [params.get(name) ?? '', set];
}
