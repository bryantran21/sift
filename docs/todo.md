# sift todo

Living list. Newest decisions at the top of each section; check items off as they ship.

## Now: turn on Google sign-in (code is live; about 15 min of setup)

The "Sign in" button stays hidden until step 3 is done, so nothing looks broken meanwhile.

1. **Google Cloud Console → APIs & Services → OAuth consent screen** (Google Auth Platform):
   - Choose External. App name `sift`, your support email. Default scopes only (email, profile, openid).
   - Audience: leave it in **Testing** and add each friend's Google email under *Test users* (up to 100). Only they can sign in.
2. **Credentials → Create credentials → OAuth client ID → Web application:**
   - Authorized JavaScript origins: `https://sift.bhtran.com`
   - Authorized redirect URIs: `https://nscvycofkdfphjffsspg.supabase.co/auth/v1/callback`
   - Copy the **Client ID** and **Client secret**.
3. **Supabase → Authentication → Sign In / Providers → Google:** enable it, paste the ID and secret, save.
4. **Supabase → Authentication → URL Configuration:**
   - Site URL: `https://sift.bhtran.com`
   - Redirect URLs: add `https://sift.bhtran.com/**` and `http://localhost:3000/**`
5. Recommended: **Supabase → Sign In / Providers → Email:** turn it off. sift doesn't use email/password, and leaving it on lets anyone create accounts through Supabase's API.

**Make Google say "sift.bhtran.com" instead of the Supabase URL** (about 5 min; do it in this order):

1. Google Cloud → Clients → sift → Authorized redirect URIs: **add** `https://sift.bhtran.com/auth/google/callback`. Keep the Supabase one as the fallback.
2. Vercel → sift → Settings → Environment Variables, **Production** only: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (same values as in Supabase).
3. Redeploy. To undo, remove the two variables and redeploy.

Then: open sift.bhtran.com, click **Sign in**, and tell me. I'll check the signed-in menu and the sync.

## Next: email alerts

Decided (2026-11-09):

- Anyone can sign up; built for a small user base.
- Follow **specific companies**. Per company, pick **instant**, **daily**, or **weekly**.
- Instant = sent at the end of each ingest run that finds new jobs (currently every 2–6 h, because GitHub delays scheduled runs).
- Send from `alerts@sift.bhtran.com` through **Resend** (free tier: 3,000/month, 100/day). DNS for bhtran.com is on Vercel; there are no existing mail records, so nothing conflicts.
- Postal address: skipped for now. Alerts people ask for, with no ads, likely aren't "commercial" under CAN-SPAM. Add a PO box before adding any ads or promotions.

**You (about 10 min):**
- [ ] Create a Resend account and add the domain `sift.bhtran.com`.
- [ ] Paste Resend's DNS records into Vercel → Domains → bhtran.com → DNS Records, and wait for "verified".
- [ ] Put the Resend API key in Vercel env (`RESEND_API_KEY`) and in GitHub Actions secrets.

**Build (about 1 day, 3 PRs):**
- [ ] PR 1, sign-up (about 3 h): `subscribers` + `subscriptions` tables, sign-up form, double opt-in confirmation email, settings page, one-click unsubscribe (`List-Unsubscribe` header).
- [ ] PR 2, sender (about 3 h): `pnpm alerts:send --mode instant|daily|weekly`, a per-subscription "last sent" watermark, the board's role grouping, and hooks in GitHub Actions (after ingest, daily ~9am ET, Mondays).
- [ ] PR 3, polish (about 2 h): "Get alerts" button on the board, bounce/complaint webhook → suppress address, test send.

## Later

- [ ] Self-healing ingest: auto-disable boards that return 404 several runs in a row (about 45 min). Current dead boards: Beacon Software, Firetiger, Tempo, Tilde Research (404), Cloudforce (timeout).
- [ ] Run ingest more often / more reliably than GitHub's cron allows (makes "instant" alerts faster).
- [ ] Decide on the uncommitted `scripts/score-resume.ts` + `src/scoring/resume.ts`: keep (commit) or delete.
- [ ] Blocked careers sites (Radancy, Taleo, etc.): bespoke JSON adapters, one company at a time. See `docs/coverage-report.md`.

## Done

- [x] 2026-12-23: Optional Google sign-in (Supabase Auth). A signed-in user's companies, résumé skills and tracker sync to the account, and the first sign-in copies in what the browser already had. Anonymous use is unchanged.

- [x] 2026-11-09: UI revisions: light/dark toggle (follows OS until clicked); removed Tags and Tiers filters and the T1 badge; fixed-grid filter bar (no reflow when a filter is picked); Clear also clears a saved company watchlist; "Any mode" is now "Any work setting".
- [x] 2026-11-09: Prod outage fixes: transaction pooler (#33), no query pipelining (#34).
- [x] Board view (#32), grouping + pay by location, F500 + industries, blocked list, robust ingest.
