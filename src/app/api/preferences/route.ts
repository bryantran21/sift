import { getOwnerId } from '../../../lib/device';
import { cleanPreferences } from '../../../lib/preferences';
import { savePreferences } from '../../../db/profile';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// PUT the whole set; saved to the account when signed in, else to this device.
export async function PUT(req: Request) {
  const owner = await getOwnerId();
  if (!owner) return new Response('no device id', { status: 400 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return new Response('bad json', { status: 400 });
  const preferences = cleanPreferences(body);
  await savePreferences(owner, preferences);
  return Response.json({ preferences });
}
