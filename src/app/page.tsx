import { getFeed, getFeedMeta, getCompanies, PAGE_SIZE, type FeedParams } from '../db/feed';
import { logoFor } from '../lib/logos';
import { isIndustry } from '../data/industries';
import { getOwnerId, savedWatchlist } from '../lib/device';
import { currentUser, googleSignInEnabled } from '../lib/auth';
import { redirect } from 'next/navigation';
import { EMPTY_PROFILE, getProfile } from '../db/profile';
import { pendingCount } from '../db/access';
import { hasPreferences } from '../lib/preferences';
import { getCooldownStatuses } from '../db/events';
import type { Seniority, WorkMode } from '../types';
import { FeedFilters } from './feed-filters';
import { FeedTable } from './feed-table';
import { FeedBoard } from './feed-board';
import { ResumeBar } from './resume-bar';
import { ThemeToggle } from './theme-toggle';
import { AccountMenu } from './account-menu';

export const dynamic = 'force-dynamic';

const WORK_MODES: WorkMode[] = ['remote', 'hybrid', 'onsite', 'unknown'];
const SENIORITIES: Seniority[] = ['intern', 'new-grad', 'mid', 'senior', 'staff+'];

type SP = Record<string, string | string[] | undefined>;

function parse(sp: SP): FeedParams {
  const g = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) as string | undefined;
  const tier = Number(g('tier'));
  const mode = g('mode');
  const rec = g('recency');
  const level = g('level');
  return {
    q: g('q')?.trim() || undefined,
    tier: tier === 1 || tier === 2 || tier === 3 ? tier : undefined,
    mode: WORK_MODES.includes(mode as WorkMode) ? (mode as WorkMode) : undefined,
    tag: g('tag') || undefined,
    industry: isIndustry(g('industry')) ? g('industry') : undefined,
    recency: rec === 'green' || rec === 'yellow' || rec === 'red' ? rec : undefined,
    seniority: SENIORITIES.includes(level as Seniority) ? level : undefined,
    company: g('company')?.trim() || undefined,
    companies: g('companies')
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    sort: g('sort') === 'match' ? 'match' : undefined,
    minMatch: Number(g('minmatch')) > 0 ? Number(g('minmatch')) : undefined,
    page: Math.max(1, Number(g('page')) || 1),
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [user, signInEnabled] = await Promise.all([currentUser(), googleSignInEnabled()]);
  const deviceId = await getOwnerId(); // the account when signed in, else this device
  const [profile, cooldownStatuses] = deviceId
    ? await Promise.all([getProfile(deviceId), getCooldownStatuses(deviceId)])
    : [EMPTY_PROFILE, []];

  // Saved company watchlist (the account's when signed in, else the cookie mirror of
  // localStorage): a bare visit goes straight to the filtered view, so the first paint is
  // already curated — no flash of the full feed. "For you" has its own company list.
  const forYou = sp.for === 'me';
  if (!sp.companies && !sp.company && !forYou) {
    const saved = user ? profile.watchlist : await savedWatchlist();
    if (saved.length) {
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') q.set(k, v);
      q.set('companies', saved.join(','));
      redirect(`/?${q}`);
    }
  }

  const prefs = profile.preferences;
  const params: FeedParams = { ...parse(sp), forYou: forYou ? prefs : undefined };
  const view: 'board' | 'table' = sp.view === 'table' ? 'table' : 'board';

  const resumeSkills = profile.resumeSkills;
  const hasResume = resumeSkills.length > 0;
  const needsSetup = forYou && !hasResume && !hasPreferences(prefs);
  const cooldowns: Record<string, string> = {};
  for (const c of cooldownStatuses) if (c.active) cooldowns[c.company] = c.endsAt;

  const [meta, feed, companyNames, waiting] = await Promise.all([
    getFeedMeta(),
    getFeed(params, resumeSkills),
    getCompanies(),
    user?.isAdmin ? pendingCount() : 0,
  ]);
  const companies = companyNames.map((c) => ({
    name: c.company,
    industry: c.industry,
    logo: logoFor(c.company),
  }));
  const rows = feed.rows.map((r) => ({ ...r, logo: logoFor(r.company) }));

  const totalPages = Math.max(1, Math.ceil(feed.total / PAGE_SIZE));
  const healthWarn = meta.sourcesOk < meta.sourcesTotal;

  // Open the fit-finder modal via ?fit=1 while preserving the current filters.
  const fitParams = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === 'string' && k !== 'fit' && k !== 'page') fitParams.set(k, v);
  }
  fitParams.set('fit', '1');
  const fitHref = `/?${fitParams}`;

  return (
    <main className="wrap">
      <header className="masthead">
        <div className="brand">
          <span className="mark">sift</span>
          <span className="tag">job radar</span>
          <a className="fit-link" href={fitHref}>
            ✦ fit finder
          </a>
          <a className="fit-link" href="/tracker">
            ⏳ tracker
          </a>
          <a className="fit-link" href="/preferences">
            ★ preferences
          </a>
          <ThemeToggle />
          <AccountMenu user={user} signInEnabled={signInEnabled} waiting={waiting} />
        </div>
        <div className="metrics">
          <div className="metric">
            <span className="v mono">{meta.liveJobs.toLocaleString()}</span>
            <span className="k">live roles</span>
          </div>
          <div className="metric">
            <span className="v mono">{meta.addedToday.toLocaleString()}</span>
            <span className="k">added today</span>
          </div>
          <div className="metric">
            <span className={`v health${healthWarn ? ' warn' : ''}`}>
              <span className="dot" />
              {meta.sourcesOk} of {meta.sourcesTotal}
            </span>
            <span className="k">sources healthy</span>
          </div>
          <div className="metric">
            <span className="v" style={{ fontSize: 14 }}>{relTime(meta.lastSync)}</span>
            <span className="k">last sync</span>
          </div>
        </div>
      </header>

      <ResumeBar
        skillCount={resumeSkills.length}
        sortByMatch={params.sort === 'match'}
        matchesOnly={!!params.minMatch}
      />

      {typeof sp.auth_error === 'string' ? <p className="auth-error">{sp.auth_error}</p> : null}
      {typeof sp.access === 'string' && ACCESS_NOTICE[sp.access] ? (
        <p className="auth-notice">{ACCESS_NOTICE[sp.access]}</p>
      ) : null}
      <FeedFilters companies={companies} signedIn={!!user} />

      <div className="viewbar">
        <div className="viewbar-left">
          <div className="seg" role="tablist" aria-label="Jobs">
            <a className={forYou ? '' : 'on'} href={tabHref(sp, false)} role="tab" aria-selected={!forYou}>
              All jobs
            </a>
            <a className={forYou ? 'on' : ''} href={tabHref(sp, true)} role="tab" aria-selected={forYou}>
              ★ For you
            </a>
          </div>
          {needsSetup ? null : (
            <span className="viewbar-count">
              {feed.total.toLocaleString()} {feed.total === 1 ? 'role' : 'roles'}
              {params.sort === 'match' || forYou ? ' · best match first' : ' · newest first'}
              {forYou ? (
                <>
                  {' · '}
                  <a className="rb-link" href="/preferences">
                    edit preferences
                  </a>
                </>
              ) : null}
            </span>
          )}
        </div>
        <div className="seg" role="tablist" aria-label="View">
          <a className={view === 'board' ? 'on' : ''} href={viewHref(sp, 'board')} role="tab">
            Board
          </a>
          <a className={view === 'table' ? 'on' : ''} href={viewHref(sp, 'table')} role="tab">
            Table
          </a>
        </div>
      </div>

      {needsSetup ? (
        <div className="board-empty">
          <p>Tell sift what you&apos;re looking for and this tab fills with jobs that fit.</p>
          <a className="fit-btn" href="/preferences">
            Set your preferences
          </a>
        </div>
      ) : view === 'table' ? (
        <div className="tablewrap">
          <div className="scroll">
            <FeedTable rows={rows} showMatch={hasResume} cooldowns={cooldowns} />
          </div>
          <Showing sp={sp} page={params.page!} totalPages={totalPages} shown={feed.rows.length} total={feed.total} />
        </div>
      ) : (
        <>
          <FeedBoard rows={rows} showMatch={hasResume} cooldowns={cooldowns} />
          <div className="board-foot">
            <Showing sp={sp} page={params.page!} totalPages={totalPages} shown={feed.rows.length} total={feed.total} />
          </div>
        </>
      )}
    </main>
  );
}

const ACCESS_NOTICE: Record<string, string> = {
  pending: 'Thanks! Your request to join was sent. Once it’s approved, sign in again. You can keep browsing until then.',
  denied: 'This Google account hasn’t been given access. You can still browse without signing in.',
  full: 'New sign-ups are paused right now. You can still browse without signing in.',
};

// Switching tabs starts fresh (each has its own company scope) but keeps board/table.
function tabHref(sp: SP, forYou: boolean): string {
  const q = new URLSearchParams();
  if (forYou) q.set('for', 'me');
  if (sp.view === 'table') q.set('view', 'table');
  const s = q.toString();
  return s ? `/?${s}` : '/';
}

// Board is the default; ?view=table switches to the dense table. Other params are kept.
function viewHref(sp: SP, view: 'board' | 'table'): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string' && k !== 'view') q.set(k, v);
  if (view === 'table') q.set('view', 'table');
  const s = q.toString();
  return s ? `/?${s}` : '/';
}

function Showing({
  sp,
  page,
  totalPages,
  shown,
  total,
}: {
  sp: SP;
  page: number;
  totalPages: number;
  shown: number;
  total: number;
}) {
  return (
    <div className="showing">
      <span>
        Showing {shown ? (page - 1) * PAGE_SIZE + 1 : 0}–{(page - 1) * PAGE_SIZE + shown} of {total.toLocaleString()}
      </span>
      <Pager sp={sp} page={page} totalPages={totalPages} />
    </div>
  );
}

function Pager({ sp, page, totalPages }: { sp: SP; page: number; totalPages: number }) {
  const href = (n: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (typeof v === 'string' && k !== 'page') params.set(k, v);
    }
    params.set('page', String(n));
    return `/?${params}`;
  };
  return (
    <div className="pager">
      {page > 1 ? <a href={href(page - 1)}>‹ Prev</a> : <span className="disabled">‹ Prev</span>}
      <span>
        {page} / {totalPages}
      </span>
      {page < totalPages ? <a href={href(page + 1)}>Next ›</a> : <span className="disabled">Next ›</span>}
    </div>
  );
}

function relTime(d: Date | null): string {
  if (!d) return 'never';
  const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
