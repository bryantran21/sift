import { and, eq, sql } from 'drizzle-orm';
import { getDb } from './client';
import { applicationEvents, userProfile, userState } from './schema';

export interface Profile {
  resumeSkills: string[];
  dreamCompanies: string[];
  watchlist: string[];
}

// `deviceId` throughout is the owner key: a device cookie or "user:<uuid>" (getOwnerId).
export async function getProfile(deviceId: string): Promise<Profile> {
  const db = getDb();
  const [row] = await db
    .select({
      resumeSkills: userProfile.resumeSkills,
      dreamCompanies: userProfile.dreamCompanies,
      watchlist: userProfile.watchlist,
    })
    .from(userProfile)
    .where(eq(userProfile.deviceId, deviceId))
    .limit(1);
  return {
    resumeSkills: row?.resumeSkills ?? [],
    dreamCompanies: row?.dreamCompanies ?? [],
    watchlist: row?.watchlist ?? [],
  };
}

export async function saveResumeSkills(deviceId: string, skills: string[]): Promise<void> {
  const db = getDb();
  await db
    .insert(userProfile)
    .values({ deviceId, resumeSkills: skills, resumeUpdatedAt: new Date() })
    .onConflictDoUpdate({
      target: userProfile.deviceId,
      set: { resumeSkills: skills, resumeUpdatedAt: sql`now()`, updatedAt: sql`now()` },
    });
}

export async function saveDreamCompanies(deviceId: string, companies: string[]): Promise<void> {
  const db = getDb();
  await db
    .insert(userProfile)
    .values({ deviceId, dreamCompanies: companies })
    .onConflictDoUpdate({
      target: userProfile.deviceId,
      set: { dreamCompanies: companies, updatedAt: sql`now()` },
    });
}

export async function saveWatchlist(deviceId: string, companies: string[]): Promise<void> {
  const db = getDb();
  await db
    .insert(userProfile)
    .values({ deviceId, watchlist: companies })
    .onConflictDoUpdate({
      target: userProfile.deviceId,
      set: { watchlist: companies, updatedAt: sql`now()` },
    });
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/**
 * First sign-in on a device: fold what this device already had into the account, so
 * nothing is lost. Résumé skills: the account's win if it has any. Dream companies and
 * the watchlist: union (plus the device's cookie watchlist). Tracker events and job
 * states move to the account. Safe to run on every sign-in (idempotent).
 */
export async function mergeDeviceIntoAccount(device: string, owner: string, cookieWatchlist: string[]): Promise<void> {
  if (device === owner) return;
  const db = getDb();
  const [dev, acct] = await Promise.all([getProfile(device), getProfile(owner)]);
  const merged = {
    resumeSkills: acct.resumeSkills.length ? acct.resumeSkills : dev.resumeSkills,
    dreamCompanies: union(acct.dreamCompanies, dev.dreamCompanies),
    watchlist: union(union(acct.watchlist, dev.watchlist), cookieWatchlist),
  };
  await db
    .insert(userProfile)
    .values({ deviceId: owner, ...merged })
    .onConflictDoUpdate({ target: userProfile.deviceId, set: { ...merged, updatedAt: sql`now()` } });

  await db.update(applicationEvents).set({ deviceId: owner }).where(eq(applicationEvents.deviceId, device));
  // Job states are unique per (owner, job): move only the ones the account doesn't have.
  await db
    .update(userState)
    .set({ deviceId: owner })
    .where(
      and(
        eq(userState.deviceId, device),
        sql`${userState.jobId} not in (select job_id from user_state where device_id = ${owner})`,
      ),
    );
}
