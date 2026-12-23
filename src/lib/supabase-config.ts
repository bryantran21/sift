// Shared by middleware (edge) and server code, so no server-only imports here.
//
// The publishable key is designed to be public (it ships in browser bundles elsewhere):
// every table has RLS on with no policies, so it can read nothing through the REST API.
// Env vars override the defaults.
export const SUPABASE_URL = process.env.SUPABASE_URL ?? 'https://nscvycofkdfphjffsspg.supabase.co';
export const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_Mu1woHV_PBg8bJ7d5K8ghw_OjkX7PtU';

/** Supabase auth cookies are named `sb-<ref>-auth-token` (possibly chunked `.0`, `.1`). */
export function hasAuthCookie(names: string[]): boolean {
  // Not the short-lived `…-auth-token-code-verifier` cookies set during sign-in.
  return names.some((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n));
}
