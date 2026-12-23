import { cache } from 'react';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

// Optional sign-in (Google, via Supabase Auth). Anonymous visitors keep working exactly
// as before, keyed by the `sift_device` cookie; a signed-in visitor's data is keyed by
// their account instead, so it follows them across devices. See getOwnerId().
import { getAccess } from '../db/access';
import { SUPABASE_KEY, SUPABASE_URL, hasAuthCookie } from './supabase-config';
export { SUPABASE_KEY, SUPABASE_URL, hasAuthCookie };

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // Server components can't set cookies (only route handlers / middleware can);
        // middleware refreshes the session, so ignoring the write here is safe.
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          /* read-only cookie store */
        }
      },
    },
  });
}

export interface SessionUser {
  id: string;
  email: string | null;
  name: string | null;
  avatar: string | null;
  isAdmin: boolean;
}

/**
 * The signed-in user, verified from the session JWT; null when signed out or not approved
 * by an admin (src/db/access.ts). Once per request.
 */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  if (!hasAuthCookie(store.getAll().map((c) => c.name))) return null; // skip the call entirely
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.getClaims();
  const c = data?.claims;
  if (error || !c?.sub) return null;
  const access = await getAccess(c.sub);
  if (access?.status !== 'approved') return null;
  const meta = (c.user_metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return {
    id: c.sub,
    email: str(c.email),
    name: str(meta.full_name) ?? str(meta.name),
    avatar: str(meta.avatar_url) ?? str(meta.picture),
    isAdmin: access.isAdmin,
  };
});

/** Owner key for an account. Stored in the same `device_id` columns as anonymous devices. */
export function accountOwner(userId: string): string {
  return `user:${userId}`;
}

/**
 * Is Google sign-in switched on in Supabase? Read from Supabase's public auth settings
 * (cached 5 minutes), so the masthead only offers "Sign in" once it actually works.
 */
export async function googleSignInEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const s = (await res.json()) as { external?: { google?: boolean } };
    return s.external?.google === true;
  } catch {
    return false;
  }
}
