import { count, desc, eq } from 'drizzle-orm';
import { getDb } from './client';
import { accountAccess, type AccessStatus } from './schema';

// Who may use an account. Signing in with Google only files a request; an admin approves
// it on /admin. currentUser() checks this on every request, so a session Supabase issued
// is worth nothing here without an approved row, and revoking takes effect immediately.

export type AccessRow = typeof accountAccess.$inferSelect;

// Stop recording new requests past this many undecided ones, so a flood can't fill the
// table or bury real requests.
export const MAX_PENDING = 200;

export async function getAccess(userId: string): Promise<AccessRow | null> {
  const [row] = await getDb().select().from(accountAccess).where(eq(accountAccess.userId, userId)).limit(1);
  return row ?? null;
}

export async function pendingCount(): Promise<number> {
  const [row] = await getDb()
    .select({ n: count() })
    .from(accountAccess)
    .where(eq(accountAccess.status, 'pending'));
  return row?.n ?? 0;
}

/** The user's standing; a first-timer is recorded as pending ('full' = queue is at its cap). */
export async function requestAccess(u: {
  id: string;
  email: string | null;
  name: string | null;
}): Promise<AccessStatus | 'full'> {
  const existing = await getAccess(u.id);
  if (existing) return existing.status;
  if ((await pendingCount()) >= MAX_PENDING) return 'full';
  await getDb()
    .insert(accountAccess)
    .values({ userId: u.id, email: u.email?.slice(0, 320), name: u.name?.slice(0, 200) })
    .onConflictDoNothing();
  return 'pending';
}

export async function listAccess(): Promise<AccessRow[]> {
  return getDb().select().from(accountAccess).orderBy(desc(accountAccess.requestedAt)).limit(500);
}

/** Approve or deny someone. Admins can't be changed here (no locking yourself out). */
export async function setAccess(userId: string, status: 'approved' | 'denied'): Promise<boolean> {
  const row = await getAccess(userId);
  if (!row || row.isAdmin) return false;
  await getDb().update(accountAccess).set({ status, decidedAt: new Date() }).where(eq(accountAccess.userId, userId));
  return true;
}
