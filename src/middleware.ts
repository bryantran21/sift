import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_KEY, SUPABASE_URL, hasAuthCookie } from './lib/supabase-config';

// 1. Assign a durable, opaque device id on first visit. It keys anonymous visitors'
//    profile, OA log, etc. in Postgres (survives cache clears, unlike localStorage).
// 2. For signed-in visitors only, keep the Supabase session fresh: access tokens last an
//    hour, and server components can't write cookies, so the refresh happens here.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  if (hasAuthCookie(req.cookies.getAll().map((c) => c.name))) {
    const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list, headers) => {
          for (const { name, value } of list) req.cookies.set(name, value);
          res = NextResponse.next({ request: req });
          for (const { name, value, options } of list) res.cookies.set(name, value, options);
          for (const [k, v] of Object.entries(headers ?? {})) res.headers.set(k, v);
        },
      },
    });
    await sb.auth.getClaims(); // refreshes an expired token, writing new cookies via setAll
  }

  if (!req.cookies.get('sift_device')?.value) {
    res.cookies.set('sift_device', crypto.randomUUID(), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 5, // 5 years
    });
  }
  return res;
}

// Run on pages + API, skip static assets.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)'],
};
