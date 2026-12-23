'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AccessStatus } from '../../db/schema';

interface Person {
  id: string;
  name: string | null;
  email: string | null;
  status: AccessStatus;
  isAdmin: boolean;
  requestedAt: string;
}

const SECTIONS: [AccessStatus, string][] = [
  ['pending', 'Waiting for you'],
  ['approved', 'Approved'],
  ['denied', 'Denied'],
];

export function AccessList({ people }: { people: Person[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const decide = async (id: string, status: 'approved' | 'denied') => {
    setBusy(id);
    setError('');
    const ok = await fetch('/api/admin/access', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId: id, status }),
    }).then(
      (r) => r.ok,
      () => false,
    );
    if (!ok) setError("That didn't save. Reload the page and try again.");
    setBusy(null);
    router.refresh();
  };

  return (
    <>
      {error ? <p className="auth-error">{error}</p> : null}
      {SECTIONS.map(([status, label]) => {
        const list = people.filter((p) => p.status === status);
        if (!list.length && status !== 'pending') return null;
        return (
          <section key={status} className="fit-section">
            <h2 className="drawer-label">
              {label} ({list.length})
            </h2>
            {list.length ? (
              <div className="fit-list">
                {list.map((p) => (
                  <div key={p.id} className="fit-row person">
                    <div className="fit-main">
                      <div className="fit-co">{p.name ?? p.email ?? 'Unknown'}</div>
                      <div className="fit-roles">
                        {p.email ?? 'no email'} · asked {new Date(p.requestedAt).toISOString().slice(0, 10)}
                      </div>
                    </div>
                    {p.isAdmin ? (
                      <span className="fit-roles">admin</span>
                    ) : (
                      <>
                        {status !== 'approved' ? (
                          <button className="fit-btn" disabled={busy === p.id} onClick={() => void decide(p.id, 'approved')}>
                            Approve
                          </button>
                        ) : null}
                        {status !== 'denied' ? (
                          <button className="fit-btn ghost" disabled={busy === p.id} onClick={() => void decide(p.id, 'denied')}>
                            {status === 'approved' ? 'Remove access' : 'Deny'}
                          </button>
                        ) : null}
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="drawer-muted">Nobody is waiting.</div>
            )}
          </section>
        );
      })}
    </>
  );
}
