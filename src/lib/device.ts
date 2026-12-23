import { cookies } from 'next/headers';
import { accountOwner, currentUser } from './auth';

// The opaque per-device id set by middleware. Null only on the very first request before
// the cookie round-trips.
export async function getDeviceId(): Promise<string | null> {
  return (await cookies()).get('sift_device')?.value ?? null;
}

// Who owns the data for this request: the signed-in account ("user:<uuid>") when there is
// one, else this device. Profiles, the OA tracker and the saved watchlist are keyed by it,
// so signing in makes them follow the user across devices.
export async function getOwnerId(): Promise<string | null> {
  const user = await currentUser();
  return user ? accountOwner(user.id) : getDeviceId();
}

/** Sanitize a company list from a client or cookie: strings only, trimmed, deduped, capped. */
export function cleanCompanies(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out = new Set<string>();
  for (const x of list) {
    if (typeof x !== 'string') continue;
    const s = x.trim().slice(0, 100);
    if (s) out.add(s);
    if (out.size >= 300) break;
  }
  return [...out];
}

// The company watchlist the feed filters mirror into a cookie (feed-filters.tsx). Empty
// when unset, malformed, or explicitly cleared.
export async function savedWatchlist(): Promise<string[]> {
  const raw = (await cookies()).get('sift_watchlist')?.value;
  if (!raw) return [];
  try {
    return cleanCompanies(JSON.parse(decodeURIComponent(raw)));
  } catch {
    return [];
  }
}
