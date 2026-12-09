import { useMemo } from 'react';
import { defaultProfile, PROFILE_ID, type Profile } from '../../domain/entities';
import { useCollection } from './useCollection';

/**
 * The saved profile, or the defaults when none exists yet. The profile is only written when the user
 * changes a setting: creating it at start-up could overwrite the real one with defaults when the device
 * is offline and its cache is empty.
 */
export function useProfile(): { profile: Profile; saved: boolean } | undefined {
  const rows = useCollection('profile');
  return useMemo(() => {
    if (!rows) return undefined;
    const saved = rows.find(p => p.id === PROFILE_ID);
    return saved ? { profile: saved, saved: true } : { profile: defaultProfile(0), saved: false };
  }, [rows]);
}
