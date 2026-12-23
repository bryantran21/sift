import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

// POST only (a form button), so a link or prefetch can't sign someone out.
export async function POST(req: NextRequest) {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  const res = NextResponse.redirect(new URL('/', req.url), 303);
  // The watchlist cookie mirrored the account's list; don't leave it applied to this device.
  res.cookies.set('sift_watchlist', '', { path: '/', maxAge: 0 });
  return res;
}
