import { NextResponse, type NextRequest } from 'next/server';
import { accountOwner, supabaseServer } from '../../../lib/auth';
import { getDeviceId, savedWatchlist } from '../../../lib/device';
import { mergeDeviceIntoAccount } from '../../../db/profile';
import { safeNext } from '../safe-next';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Google → Supabase → here with ?code. Trade the code for a session (cookies), fold this
// device's saved data into the account, then go where the user was headed.
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'));
  const code = req.nextUrl.searchParams.get('code');
  const fail = (msg: string) => NextResponse.redirect(new URL(`/?auth_error=${encodeURIComponent(msg)}`, req.url));
  if (!code) return fail(req.nextUrl.searchParams.get('error_description') ?? 'Sign-in was cancelled.');

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail('Sign-in failed. Please try again.');

  const device = await getDeviceId();
  if (device) {
    try {
      await mergeDeviceIntoAccount(device, accountOwner(data.user.id), await savedWatchlist());
    } catch {
      // Never block sign-in on the merge; the device's data stays where it was.
    }
  }
  return NextResponse.redirect(new URL(next, req.url));
}
