import { INDUSTRY_KEYS, type Industry } from '../data/industries';
import { LEVEL_KEYS, ROLE_KEYS, type Level, type Role } from '../data/roles';

// What someone is looking for; drives the feed's "For you" tab. An empty list means "any".
export interface Preferences {
  companies: string[];
  industries: Industry[];
  roles: Role[];
  levels: Level[];
}

export const NO_PREFERENCES: Preferences = { companies: [], industries: [], roles: [], levels: [] };

/** Strings only, trimmed, deduped, capped. */
export function cleanNames(list: unknown): string[] {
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

/** Keep only known keys, in their display order. */
const known = <T extends string>(keys: T[], list: unknown): T[] =>
  Array.isArray(list) ? keys.filter((k) => list.includes(k)) : [];

/** Sanitize preferences from a client (or an old row). */
export function cleanPreferences(raw: unknown): Preferences {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    companies: cleanNames(p.companies),
    industries: known(INDUSTRY_KEYS, p.industries),
    roles: known(ROLE_KEYS, p.roles),
    levels: known(LEVEL_KEYS, p.levels),
  };
}

export function hasPreferences(p: Preferences): boolean {
  return p.companies.length + p.industries.length + p.roles.length + p.levels.length > 0;
}
