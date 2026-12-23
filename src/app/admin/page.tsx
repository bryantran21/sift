import { notFound } from 'next/navigation';
import { currentUser } from '../../lib/auth';
import { listAccess } from '../../db/access';
import { ThemeToggle } from '../theme-toggle';
import { AccountMenu } from '../account-menu';
import { AccessList } from './access-list';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'sift · people' };

// Approve or deny people who signed in with Google. A 404 for everyone else.
export default async function AdminPage() {
  const user = await currentUser();
  if (!user?.isAdmin) notFound();
  const rows = await listAccess();
  return (
    <main className="wrap">
      <header className="masthead">
        <div className="brand">
          <span className="mark">sift</span>
          <span className="tag">people</span>
          <ThemeToggle />
          <AccountMenu user={user} />
        </div>
        <a className="clear" href="/">
          ← back to feed
        </a>
      </header>
      <p className="fit-intro">
        Anyone who signs in with Google lands here first and can&apos;t use an account until you approve
        them. After you approve someone, ask them to sign in again.
      </p>
      <AccessList
        people={rows.map((r) => ({
          id: r.userId,
          name: r.name,
          email: r.email,
          status: r.status,
          isAdmin: r.isAdmin,
          requestedAt: r.requestedAt.toISOString(),
        }))}
      />
    </main>
  );
}
