import { beforeEach, describe, expect, it, vi } from 'vitest';

// Browsers block the Google popup unless it opens in the same task as the tap: linkGoogle must reach
// linkWithPopup without awaiting anything once prepareAuth has loaded the auth module.

const linkWithPopup = vi.fn(async () => ({ user: { uid: 'u1', isAnonymous: false, email: 'a@b.c', displayName: 'A' } }));

vi.mock('firebase/app', () => ({ getApps: () => [{ name: 'reviewflow3' }] }));
vi.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: { uid: 'u1', isAnonymous: true, email: null, displayName: null } }),
  GoogleAuthProvider: class { setCustomParameters() {} static credentialFromError() { return null; } },
  linkWithPopup,
}));
vi.mock('../../data/firestoreRepository', () => ({ FIREBASE_APP_NAME: 'reviewflow3' }));

describe('linkGoogle', () => {
  beforeEach(() => linkWithPopup.mockClear());

  it('opens the popup synchronously from the click once auth is prepared', async () => {
    const { linkGoogle, prepareAuth } = await import('./account');
    await prepareAuth();
    const pending = linkGoogle();
    // Nothing was awaited yet: the popup call already happened inside the click handler's task.
    expect(linkWithPopup).toHaveBeenCalledTimes(1);
    await expect(pending).resolves.toMatchObject({ kind: 'linked', info: { email: 'a@b.c' } });
  });
});
