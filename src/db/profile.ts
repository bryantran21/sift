import { and, eq, sql } from 'drizzle-orm';
import { getDb } from './client';
import { applicationEvents, userProfile, userState } from './schema';
import { NO_PREFERENCES, cleanPreferences, type Preferences } from '../lib/preferences';

export interface Profile {
  resumeSkills: string[];
  preferences: Preferences;
  watchlist: string[];
}

export const EMPTY_PROFILE: Profile = { resumeSkills: [], preferences: NO_PREFERENCES, watchlist: [] };

// `deviceId` throughout is the owner key: a device cookie or "user:<uuid>" (getOwnerId).
export async function getProfile(deviceId: string): Promise<Profile> {
  const db = getDb();
  const [row] = await db
    .select({
      resumeSkills: userProfile.resumeSkills,
      companies: userProfile.favoriteCompanies,
      industries: userProfile.prefIndustries,
      roles: userProfile.prefRoles,
      levels: userProfile.prefLevels,
      watchlist: userProfile.watchlist,
    })
    .from(userProfile)
    .where(eq(userProfile.deviceId, deviceId))
    .limit(1);
  return {
    resumeSkills: row?.resumeSkills ?? [],
    preferences: cleanPreferences(row),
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

const prefColumns = (p: Preferences) => ({
  favoriteCompanies: p.companies,
  prefIndustries: p.industries,
  prefRoles: p.roles,
  prefLevels: p.levels,
});

export async function savePreferences(deviceId: string, p: Preferences): Promise<void> {
  const db = getDb();
  const cols = prefColumns(p);
  await db
    .insert(userProfile)
    .values({ deviceId, ...cols })
    .onConflictDoUpdate({ target: userProfile.deviceId, set: { ...cols, updatedAt: sql`now()` } });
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

const union = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])];

/**
 * First sign-in on a device: fold what this device already had into the account, so
 * nothing is lost. Résumé skills: the account's win if it has any. Preferences and
 * the watchlist: union (plus the device's cookie watchlist). Tracker events and job
 * states move to the account. Safe to run on every sign-in (idempotent).
 */
export async function mergeDeviceIntoAccount(device: string, owner: string, cookieWatchlist: string[]): Promise<void> {
  if (device === owner) return;
  const db = getDb();
  const [dev, acct] = await Promise.all([getProfile(device), getProfile(owner)]);
  const merged = {
    resumeSkills: acct.resumeSkills.length ? acct.resumeSkills : dev.resumeSkills,
    ...prefColumns({
      companies: union(acct.preferences.companies, dev.preferences.companies),
      industries: union(acct.preferences.industries, dev.preferences.industries),
      roles: union(acct.preferences.roles, dev.preferences.roles),
      levels: union(acct.preferences.levels, dev.preferences.levels),
    }),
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
