'use client';

import { useEffect, useRef, useState } from 'react';
import type { SessionUser } from '../lib/auth';

// Masthead sign-in / account control. Server pages pass the user they already know;
// client pages (the tracker) omit it and it's fetched from /api/me.
export function AccountMenu({
  user: initial,
  signInEnabled: initialEnabled,
}: {
  user?: SessionUser | null;
  signInEnabled?: boolean;
}) {
  const [user, setUser] = useState<SessionUser | null | undefined>(initial);
  const [enabled, setEnabled] = useState(initialEnabled ?? false);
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
      .then((d: { user: SessionUser | null; signInEnabled?: boolean }) => {
        setUser(d.user);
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
  return (
    <div className="acct" ref={rootRef}>
      <button type="button" className="acct-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={label}>
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatar} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className="acct-initial">{label.slice(0, 1).toUpperCase()}</span>
        )}
      </button>
      {open ? (
        <div className="acct-menu" role="menu">
          <div className="acct-who">
            <strong>{label}</strong>
            {user.email && user.name ? <span>{user.email}</span> : null}
          </div>
          <div className="acct-note">Your companies, résumé skills and tracker sync to this account.</div>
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
            <button type="submit" className="acct-out">
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
