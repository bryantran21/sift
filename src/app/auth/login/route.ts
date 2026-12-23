import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/auth';
import { PENDING_COOKIE, googleAuthUrl, googleCreds, newPendingSignIn } from '../../../lib/google-oauth';
import { signInFailed } from '../finish';
import { safeNext } from '../safe-next';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /auth/login?next=/somewhere → Google's login page, then back to a callback:
// /auth/google/callback when we hold Google credentials (login page says "sift.bhtran.com"),
// else through Supabase to /auth/callback (login page says "<project>.supabase.co").
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'));

  const creds = googleCreds();
  if (creds) {
    const pending = newPendingSignIn(next);
    const res = NextResponse.redirect(googleAuthUrl(creds.clientId, req.nextUrl.origin, pending));
    res.cookies.set(PENDING_COOKIE, JSON.stringify(pending), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax', // sent on Google's top-level redirect back
      path: '/auth',
      maxAge: 600,
    });
    return res;
  }

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${req.nextUrl.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return signInFailed(req, 'Sign-in is not available right now.');
  return NextResponse.redirect(data.url);
}
