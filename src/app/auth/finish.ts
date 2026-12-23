import { NextResponse, type NextRequest } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { accountOwner, supabaseServer } from '../../lib/auth';
import { getDeviceId, savedWatchlist } from '../../lib/device';
import { requestAccess } from '../../db/access';
import { mergeDeviceIntoAccount } from '../../db/profile';

// Shared tail of both sign-in callbacks.

export function signInFailed(req: NextRequest, msg: string) {
  return NextResponse.redirect(new URL(`/?auth_error=${encodeURIComponent(msg)}`, req.url));
}

/**
 * Google vouched for them; now check an admin has. If not, file the request, drop the
 * session and say so. Approved: fold this device's saved data into the account, then go
 * where they were headed.
 */
export async function signInDone(
  req: NextRequest,
  sb: Awaited<ReturnType<typeof supabaseServer>>,
  user: User,
  next: string,
) {
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
  const meta = user.user_metadata ?? {};
  const access = await requestAccess({
    id: user.id,
    email: str(user.email),
    name: str(meta.full_name) ?? str(meta.name),
  });
  if (access !== 'approved') {
    await sb.auth.signOut({ scope: 'local' });
    return NextResponse.redirect(new URL(`/?access=${access}`, req.url));
  }

  const device = await getDeviceId();
  if (device) {
    try {
      await mergeDeviceIntoAccount(device, accountOwner(user.id), await savedWatchlist());
    } catch {
      // Never block sign-in on the merge; the device's data stays where it was.
    }
  }
  return NextResponse.redirect(new URL(next, req.url));
}
