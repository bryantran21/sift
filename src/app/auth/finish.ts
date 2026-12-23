import { NextResponse, type NextRequest } from 'next/server';
import { accountOwner } from '../../lib/auth';
import { getDeviceId, savedWatchlist } from '../../lib/device';
import { mergeDeviceIntoAccount } from '../../db/profile';

// Shared tail of both sign-in callbacks.

export function signInFailed(req: NextRequest, msg: string) {
  return NextResponse.redirect(new URL(`/?auth_error=${encodeURIComponent(msg)}`, req.url));
}

/** Fold this device's saved data into the account, then go where the user was headed. */
export async function signInDone(req: NextRequest, userId: string, next: string) {
  const device = await getDeviceId();
  if (device) {
    try {
      await mergeDeviceIntoAccount(device, accountOwner(userId), await savedWatchlist());
    } catch {
      // Never block sign-in on the merge; the device's data stays where it was.
    }
  }
  return NextResponse.redirect(new URL(next, req.url));
}
