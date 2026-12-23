import { currentUser, googleSignInEnabled } from '../../../lib/auth';
import { pendingCount } from '../../../db/access';

export const dynamic = 'force-dynamic';

// The signed-in user for client pages (the tracker); { user: null } when signed out.
export async function GET() {
  const [user, signInEnabled] = await Promise.all([currentUser(), googleSignInEnabled()]);
  return Response.json({ user, signInEnabled, waiting: user?.isAdmin ? await pendingCount() : 0 });
}
