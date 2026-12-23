import { currentUser, accountOwner } from '../../../lib/auth';
import { cleanCompanies } from '../../../lib/device';
import { getProfile, saveWatchlist } from '../../../db/profile';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// The signed-in account's company watchlist. Anonymous visitors keep theirs in the
// browser (localStorage + cookie), so these are account-only.
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ companies: null });
  return Response.json({ companies: (await getProfile(accountOwner(user.id))).watchlist });
}

export async function PUT(req: Request) {
  const user = await currentUser();
  if (!user) return new Response('sign in to sync your companies', { status: 401 });
  let body: { companies?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response('bad json', { status: 400 });
  }
  if (!Array.isArray(body.companies)) return new Response('companies must be a string[]', { status: 400 });
  const companies = cleanCompanies(body.companies);
  await saveWatchlist(accountOwner(user.id), companies);
  return Response.json({ companies });
}
