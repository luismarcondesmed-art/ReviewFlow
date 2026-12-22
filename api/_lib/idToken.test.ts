import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { uidFromToken } from './idToken';

const pair = await generateKeyPair('RS256');
const other = await generateKeyPair('RS256');
const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k', alg: 'RS256' }] });

describe('uidFromToken', () => {
  const token = ({ project = 'rf', exp = '1h', key = pair.privateKey } = {}) => new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: 'k' }).setSubject('u1').setIssuedAt()
    .setIssuer(`https://securetoken.google.com/${project}`).setAudience(project).setExpirationTime(exp).sign(key);

  it('returns the account of a valid token', async () => {
    expect(await uidFromToken('rf', await token(), keys)).toBe('u1');
  });
  it('refuses other projects, expired tokens, other signers and garbage', async () => {
    expect(await uidFromToken('rf', await token({ project: 'other' }), keys)).toBeUndefined();
    expect(await uidFromToken('rf', await token({ exp: '-1h' }), keys)).toBeUndefined();
    expect(await uidFromToken('rf', await token({ key: other.privateKey }), keys)).toBeUndefined();
    expect(await uidFromToken('rf', 'abc', keys)).toBeUndefined();
  });
});
