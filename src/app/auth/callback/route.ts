import type { NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/auth';
import { signInDone, signInFailed } from '../finish';
import { safeNext } from '../safe-next';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Google → Supabase → here with ?code. Trade the code for a session (cookies).
// Used when GOOGLE_CLIENT_ID/SECRET aren't set; otherwise see ../google/callback.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (!code) return signInFailed(req, req.nextUrl.searchParams.get('error_description') ?? 'Sign-in was cancelled.');

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.user) return signInFailed(req, 'Sign-in failed. Please try again.');
  return signInDone(req, sb, data.user, safeNext(req.nextUrl.searchParams.get('next')));
}
