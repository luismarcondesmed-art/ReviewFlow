import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLLECTIONS } from './entities';

// The Firestore rules whitelist the 3.0 collections; a collection missing there fails every write.
describe('firestore.rules', () => {
  it('allows exactly the collections the app writes', () => {
    const rules = readFileSync(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8');
    const list = rules.match(/collection in \[([^\]]+)\]/)?.[1] ?? '';
    const allowed = [...list.matchAll(/'([a-z]+)'/g)].map(m => m[1]);
    expect([...allowed].sort()).toEqual([...COLLECTIONS].sort());
  });
});
