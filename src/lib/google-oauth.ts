import { createHash, randomBytes } from 'node:crypto';

// Talk to Google directly instead of through Supabase's hosted redirect. Google's login
// page names whichever host it returns to, so this shows "sift.bhtran.com" rather than
// "<project>.supabase.co". Supabase still verifies the ID token and issues the session.
//
// On only when both env vars are set; otherwise /auth/login uses Supabase's redirect.
// Every origin using it needs `<origin>/auth/google/callback` registered in Google Cloud.

export interface GoogleCreds {
  clientId: string;
  clientSecret: string;
}

export function googleCreds(env: Record<string, string | undefined> = process.env): GoogleCreds | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** Held in a short-lived httpOnly cookie between /auth/login and the callback. */
export interface PendingSignIn {
  state: string; // CSRF: must come back unchanged
  nonce: string; // ties the ID token to this attempt
  verifier: string; // PKCE
  next: string;
}

export const PENDING_COOKIE = 'sift_oauth';
export const CALLBACK_PATH = '/auth/google/callback';

const token = () => randomBytes(32).toString('base64url');

export function newPendingSignIn(next: string): PendingSignIn {
  return { state: token(), nonce: token(), verifier: token(), next };
}

export function parsePending(raw: string | undefined): PendingSignIn | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<PendingSignIn> | null;
    const ok = [p?.state, p?.nonce, p?.verifier, p?.next].every((v) => typeof v === 'string' && v);
    return ok ? (p as PendingSignIn) : null;
  } catch {
    return null;
  }
}

export function googleAuthUrl(clientId: string, origin: string, p: PendingSignIn): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: origin + CALLBACK_PATH,
    response_type: 'code',
    scope: 'openid email profile',
    state: p.state,
    // Supabase is given the raw nonce and compares its SHA-256 (hex) with the token's.
    nonce: createHash('sha256').update(p.nonce).digest('hex'),
    code_challenge: createHash('sha256').update(p.verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return url.toString();
}

/** Trade Google's one-time code for tokens; null if Google refuses. */
export async function exchangeGoogleCode(
  creds: GoogleCreds,
  origin: string,
  code: string,
  verifier: string,
): Promise<{ idToken: string; accessToken?: string } | null> {
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        code,
        code_verifier: verifier,
        redirect_uri: origin + CALLBACK_PATH,
        grant_type: 'authorization_code',
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json()) as { id_token?: string; access_token?: string; error?: string };
    if (!res.ok || !body.id_token) {
      console.error('google token exchange failed:', res.status, body.error); // e.g. invalid_client
      return null;
    }
    return { idToken: body.id_token, accessToken: body.access_token };
  } catch (e) {
    console.error('google token exchange failed:', e instanceof Error ? e.message : e);
    return null;
  }
}
