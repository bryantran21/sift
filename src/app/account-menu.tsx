'use client';

import { useEffect, useRef, useState } from 'react';
import type { SessionUser } from '../lib/auth';

// Masthead sign-in / account control. Server pages pass the user they already know;
// client pages (the tracker) omit it and it's fetched from /api/me.
export function AccountMenu({
  user: initial,
  signInEnabled: initialEnabled,
  waiting: initialWaiting = 0,
}: {
  user?: SessionUser | null;
  signInEnabled?: boolean;
  waiting?: number; // sign-up requests to decide (admins only)
}) {
  const [user, setUser] = useState<SessionUser | null | undefined>(initial);
  const [enabled, setEnabled] = useState(initialEnabled ?? false);
  const [waiting, setWaiting] = useState(initialWaiting);
  const [open, setOpen] = useState(false);
  // Where to land after sign-in; read after mount so server and client markup match.
  const [next, setNext] = useState('/');
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => setNext(window.location.pathname + window.location.search), []);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (initial !== undefined) return;
    fetch('/api/me')
      .then((r) => r.json())
      .then((d: { user: SessionUser | null; signInEnabled?: boolean; waiting?: number }) => {
        setUser(d.user);
        setWaiting(d.waiting ?? 0);
        setEnabled(!!d.signInEnabled);
      })
      .catch(() => setUser(null));
  }, [initial]);

  if (user === undefined) return null; // still loading (client pages only)

  if (!user) {
    // Hidden until Google sign-in is switched on in Supabase (no dead button).
    if (!enabled) return null;
    return (
      <a className="fit-link" href={`/auth/login?next=${encodeURIComponent(next)}`} title="Sign in to sync your companies across devices">
        Sign in
      </a>
    );
  }

  const label = user.name ?? user.email ?? 'Account';
  const waitingLabel = waiting ? `${waiting} waiting for approval` : '';
  return (
    <div className="acct" ref={rootRef}>
      <button type="button" className="acct-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={waitingLabel ? `${label} · ${waitingLabel}` : label}>
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className="acct-initial">{label.slice(0, 1).toUpperCase()}</span>
        )}
      </button>
      {waiting ? <span className="acct-dot" aria-hidden /> : null}
      {open ? (
        <div className="acct-menu" role="menu">
          <div className="acct-who">
            <strong>{label}</strong>
            {user.email && user.name ? <span>{user.email}</span> : null}
          </div>
          <div className="acct-note">Your preferences, résumé skills and tracker sync to this account.</div>
          <a className="acct-out" href="/preferences">
            Preferences
          </a>
          {user.isAdmin ? (
            <a className="acct-out" href="/admin">
              People{waitingLabel ? <span className="acct-waiting"> · {waitingLabel}</span> : null}
            </a>
          ) : null}
          <form
            action="/auth/logout"
            method="post"
            onSubmit={() => {
              // Don't leave the account's list applied to this browser after signing out.
              try {
                localStorage.removeItem('sift_watchlist');
              } catch {
                /* ignore */
              }
            }}
          >
            <button type="submit" className="acct-out danger">
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
