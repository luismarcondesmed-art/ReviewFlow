import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';

// Firebase ID tokens, checked as in https://firebase.google.com/docs/auth/admin/verify-id-tokens.
// Not with firebase-admin/auth: it require()s an ES module, which Vercel's Node 22 runtime refuses.

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

/** The account behind a token, or undefined when it is not valid for this project. */
export async function uidFromToken(projectId: string, token: string, keys: JWTVerifyGetKey = googleKeys): Promise<string | undefined> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'], audience: projectId, issuer: `https://securetoken.google.com/${projectId}`, requiredClaims: ['exp', 'iat', 'sub'],
    });
    return payload.sub || undefined;
  } catch { return undefined; }
}
