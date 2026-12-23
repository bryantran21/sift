import type { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { supabaseServer } from '../../../../lib/auth';
import { PENDING_COOKIE, exchangeGoogleCode, googleCreds, parsePending } from '../../../../lib/google-oauth';
import { signInDone, signInFailed } from '../../finish';
import { safeNext } from '../../safe-next';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Google → here with ?code&state. Trade the code for an ID token, then have Supabase
// verify it (signature, audience, nonce) and start the session.
export async function GET(req: NextRequest) {
  const store = await cookies();
  const pending = parsePending(store.get(PENDING_COOKIE)?.value);
  store.delete({ name: PENDING_COOKIE, path: '/auth' }); // single use

  const q = req.nextUrl.searchParams;
  const creds = googleCreds();
  const code = q.get('code');
  if (q.get('error')) return signInFailed(req, 'Sign-in was cancelled.');
  if (!creds || !code || !pending || q.get('state') !== pending.state) {
    return signInFailed(req, 'Sign-in expired. Please try again.');
  }

  const tokens = await exchangeGoogleCode(creds, req.nextUrl.origin, code, pending.verifier);
  if (!tokens) return signInFailed(req, 'Sign-in failed. Please try again.');

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithIdToken({
    provider: 'google',
    token: tokens.idToken,
    access_token: tokens.accessToken,
    nonce: pending.nonce,
  });
  if (error || !data.user) {
    console.error('supabase id-token sign-in failed:', error?.message);
    return signInFailed(req, 'Sign-in failed. Please try again.');
  }
  return signInDone(req, sb, data.user, safeNext(pending.next));
}
