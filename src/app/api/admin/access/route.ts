import { currentUser } from '../../../../lib/auth';
import { setAccess } from '../../../../db/access';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST { userId, status: 'approved' | 'denied' } — admins only.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user?.isAdmin) return new Response('not found', { status: 404 });
  const body = (await req.json().catch(() => null)) as { userId?: unknown; status?: unknown } | null;
  const status = body?.status;
  if (typeof body?.userId !== 'string' || (status !== 'approved' && status !== 'denied')) {
    return new Response('userId and status (approved | denied) are required', { status: 400 });
  }
  if (!(await setAccess(body.userId, status))) return new Response('cannot change that account', { status: 409 });
  return Response.json({ ok: true });
}
