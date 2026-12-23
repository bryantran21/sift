import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/auth';
import { safeNext } from '../safe-next';

export const dynamic = 'force-dynamic';

// GET /auth/login?next=/somewhere → Google's consent screen (via Supabase), then back to
// /auth/callback. The PKCE verifier rides in a cookie set here.
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'));
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${req.nextUrl.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) {
    return NextResponse.redirect(new URL(`/?auth_error=${encodeURIComponent('Sign-in is not available right now.')}`, req.url));
  }
  return NextResponse.redirect(data.url);
}
