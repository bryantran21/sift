import { currentUser, googleSignInEnabled } from '../../lib/auth';
import { getOwnerId, savedWatchlist } from '../../lib/device';
import { logoFor } from '../../lib/logos';
import { getCompanies } from '../../db/feed';
import { EMPTY_PROFILE, getProfile } from '../../db/profile';
import { pendingCount } from '../../db/access';
import { ThemeToggle } from '../theme-toggle';
import { AccountMenu } from '../account-menu';
import { PreferencesForm } from './preferences-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'sift · preferences' };

export default async function PreferencesPage() {
  const [user, signInEnabled] = await Promise.all([currentUser(), googleSignInEnabled()]);
  const owner = await getOwnerId();
  const [profile, companyNames, waiting] = await Promise.all([
    owner ? getProfile(owner) : EMPTY_PROFILE,
    getCompanies(),
    user?.isAdmin ? pendingCount() : 0,
  ]);
  return (
    <main className="wrap">
      <header className="masthead">
        <div className="brand">
          <span className="mark">sift</span>
          <span className="tag">preferences</span>
          <ThemeToggle />
          <AccountMenu user={user} signInEnabled={signInEnabled} waiting={waiting} />
        </div>
        <a className="clear" href="/">
          ← back to feed
        </a>
      </header>
      <p className="fit-intro">
        Pick what you&apos;re looking for and the feed&apos;s <strong>For you</strong> tab shows the jobs that fit, best
        first. Leave anything blank to mean “any”.{' '}
        {user ? 'Saved to your account.' : 'Saved to this browser. Sign in to use it on every device.'}
      </p>
      <PreferencesForm
        initial={profile.preferences}
        initialSkills={profile.resumeSkills}
        feedCompanies={user ? profile.watchlist : await savedWatchlist()}
        companies={companyNames.map((c) => ({ name: c.company, industry: c.industry, logo: logoFor(c.company) }))}
      />
    </main>
  );
}
