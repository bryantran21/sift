'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { monogram } from '../lib/avatar';
import { INDUSTRIES, INDUSTRY_KEYS, type Industry } from '../data/industries';

// The company watchlist is stored locally (per browser) so a curated set of companies
// sticks across visits without an account; signed-in users also sync it to their account
// (/api/watchlist), which is then the source of truth. It's mirrored into the `companies`
// URL param so the server filters across the whole feed (not just the current page).
const WATCHLIST_KEY = 'sift_watchlist';

function loadWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function saveWatchlist(list: string[], signedIn = false): Promise<unknown> {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
  } catch {
    /* ignore (private mode / disabled storage) */
  }
  // Mirrored to a cookie so the server can render the watchlist-filtered feed on first
  // paint (page.tsx) instead of flashing the full feed before this effect re-filters it.
  document.cookie = `${WATCHLIST_KEY}=${encodeURIComponent(JSON.stringify(list))}; path=/; max-age=31536000; samesite=lax`;
  if (!signedIn) return Promise.resolve();
  // Awaited by callers before navigating: the next server render reads the account's
  // list, so it must already be saved (or a cleared list would redirect straight back).
  return fetch('/api/watchlist', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ companies: list }),
    keepalive: true,
  }).catch(() => undefined);
}

const MODES: [string, string][] = [
  ['', 'Any work setting'],
  ['onsite', 'Onsite'],
  ['hybrid', 'Hybrid'],
  ['remote', 'Remote'],
  ['unknown', 'Not stated'],
];
const RECENCY: [string, string][] = [
  ['', 'Any age'],
  ['green', '< 24h'],
  ['yellow', '< 7 days'],
  ['red', '> 7 days'],
];
const LEVELS: [string, string][] = [
  ['', 'Any level'],
  ['intern', 'Intern'],
  ['new-grad', 'New Grad'],
  ['mid', 'Mid'],
  ['senior', 'Senior'],
  ['staff+', 'Staff+'],
];

export interface CompanyOpt {
  name: string;
  logo: string | null;
  industry?: string;
}

export function FeedFilters({ companies = [], signedIn = false }: { companies?: CompanyOpt[]; signedIn?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);

  // Read the LIVE URL (not the `sp` snapshot) so rapid successive updates — e.g. a
  // debounced search clear racing an immediate dropdown change — merge onto the
  // latest params instead of clobbering each other with a stale snapshot.
  const update = useCallback(
    (patch: Record<string, string>) => {
      const params = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      for (const k of ['page', 'access', 'auth_error']) params.delete(k); // reset paging, drop one-time notices
      router.replace(params.toString() ? `${pathname}?${params}` : pathname);
    },
    [router, pathname],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The active company scope = the multi-select watchlist (`companies`) plus any single
  // `company` deep link (from the fit modal / tracker).
  const selectedCompanies = useMemo(() => {
    const multi = (sp.get('companies') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const single = sp.get('company')?.trim();
    return [...new Set([...multi, ...(single ? [single] : [])])];
  }, [sp]);

  const setCompanies = useCallback(
    async (next: string[]) => {
      await saveWatchlist(next, signedIn);
      update({ companies: next.join(','), company: '' });
    },
    [update, signedIn],
  );

  // On first load, re-apply the saved watchlist if the URL isn't already company-scoped.
  // Signed in, the server already applied the account's list (page.tsx), so skip it.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    if (signedIn) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('companies') || params.get('company') || params.get('for')) return;
    const saved = loadWatchlist();
    if (saved.length) {
      saveWatchlist(saved); // writes the cookie for lists saved before it existed
      update({ companies: saved.join(',') });
    }
  }, [update, signedIn]);

  // Debounced live search: the input drives `q` directly so the visible box always
  // matches the URL. Previously `q` changed only on Enter, so clearing the box left a
  // stale `q` that other filter changes carried along — emptying the feed.
  const [text, setText] = useState(sp.get('q') ?? '');
  const qTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const urlQ = sp.get('q') ?? '';
  useEffect(() => {
    // reflect external `q` changes (e.g. the Clear link) without clobbering typing
    if (document.activeElement !== searchRef.current) setText(urlQ);
  }, [urlQ]);

  const onSearch = (v: string) => {
    setText(v);
    if (qTimer.current) clearTimeout(qTimer.current);
    // Clear immediately so it can't race a subsequent filter change; debounce typing.
    if (v.trim() === '') {
      update({ q: '' });
      return;
    }
    qTimer.current = setTimeout(() => update({ q: v.trim() }), 300);
  };
  const flushSearch = () => {
    if (qTimer.current) clearTimeout(qTimer.current);
    update({ q: text.trim() });
  };

  const clearAll = async () => {
    if (qTimer.current) clearTimeout(qTimer.current);
    setText('');
    await saveWatchlist([], signedIn);
    const keep = new URLSearchParams();
    for (const k of ['view', 'for', 'sort', 'minmatch']) {
      const v = sp.get(k);
      if (v) keep.set(k, v);
    }
    router.replace(keep.toString() ? `${pathname}?${keep}` : pathname);
  };

  const hasFilters = ['q', 'level', 'tier', 'tag', 'industry', 'mode', 'recency', 'company', 'companies'].some(
    (k) => sp.get(k),
  );

  // Only offer industries that actually have companies in the feed, in taxonomy order.
  const industryOpts = useMemo((): [string, string][] => {
    const present = new Set(companies.map((c) => c.industry ?? 'tech'));
    return [['', 'All industries'], ...INDUSTRY_KEYS.filter((k) => present.has(k)).map((k): [string, string] => [k, INDUSTRIES[k]])];
  }, [companies]);
  const industry = sp.get('industry') ?? '';

  return (
    <div className="toolbar">
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          flushSearch();
        }}
      >
        <span className="ic">⌕</span>
        <input
          ref={searchRef}
          type="search"
          value={text}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search company, title, location  ( / )"
          aria-label="Search"
          autoComplete="off"
        />
      </form>
      <div className="selects">
        <Ctrl name="industry" value={industry} opts={industryOpts} onChange={(v) => update({ industry: v })} />
        <CompanyChecklist
          companies={companies}
          industry={industry}
          selected={selectedCompanies}
          onChange={setCompanies}
        />
        <Ctrl name="level" value={sp.get('level') ?? ''} opts={LEVELS} onChange={(v) => update({ level: v })} />
        <Ctrl name="mode" label="Work setting" value={sp.get('mode') ?? ''} opts={MODES} onChange={(v) => update({ mode: v })} />
        <Ctrl name="recency" value={sp.get('recency') ?? ''} opts={RECENCY} onChange={(v) => update({ recency: v })} />
        {/* Always rendered (hidden when idle) so it doesn't shift the grid. */}
        <button type="button" className="clear" hidden={!hasFilters} onClick={clearAll}>
          Clear
        </button>
      </div>
    </div>
  );
}

function Ctrl({
  name,
  label,
  value,
  opts,
  onChange,
}: {
  name: string;
  label?: string;
  value: string;
  opts: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <select className="ctrl" name={name} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label ?? name} title={label}>
      {opts.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

// A multi-select company watchlist: tick the companies you want and the feed narrows to
// just those (server-side, across all pages). Native <select> can't do logos + checkboxes,
// so this is a custom popup. Selection is mirrored to localStorage by the parent.
export function CompanyChecklist({
  companies,
  industry,
  selected,
  onChange,
  emptyLabel,
}: {
  companies: CompanyOpt[];
  industry: string; // active industry filter ('' = all) — scopes the list
  selected: string[];
  onChange: (next: string[]) => void;
  emptyLabel?: string; // when picking nothing doesn't mean "all" (preferences)
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Industry groups start collapsed (Tech alone has hundreds of boards); searching or an
  // active industry filter expands everything that matches.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['_selected']));
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const toggleGroup = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const selSet = useMemo(() => new Set(selected), [selected]);

  // Your picks first (a "Selected" group, so the set is easy to review), then every other
  // company grouped under its industry in taxonomy order. An active industry filter scopes
  // the groups to that industry; the search box filters within all of it.
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (c: CompanyOpt) => !q || c.name.toLowerCase().includes(q);
    const byName = (a: CompanyOpt, b: CompanyOpt) => a.name.localeCompare(b.name);

    const out: { key: string; label: string; items: CompanyOpt[] }[] = [];
    const picked = companies.filter((c) => selSet.has(c.name) && matches(c)).sort(byName);
    if (picked.length) out.push({ key: '_selected', label: 'Selected', items: picked });

    const byIndustry = new Map<string, CompanyOpt[]>();
    for (const c of companies) {
      const ind = c.industry ?? 'tech';
      if (selSet.has(c.name) || !matches(c) || (industry && ind !== industry)) continue;
      const arr = byIndustry.get(ind) ?? [];
      arr.push(c);
      byIndustry.set(ind, arr);
    }
    for (const k of INDUSTRY_KEYS) {
      const items = byIndustry.get(k);
      if (items?.length) out.push({ key: k, label: INDUSTRIES[k as Industry], items: items.sort(byName) });
    }
    return out;
  }, [companies, query, selSet, industry]);
  const shown = groups.reduce((n, g) => n + g.items.length, 0);
  const autoExpand = query.trim() !== '' || industry !== '';

  const toggle = (name: string) => {
    onChange(selSet.has(name) ? selected.filter((n) => n !== name) : [...selected, name]);
  };

  const count = selected.length;
  const label = count === 0 ? (emptyLabel ?? 'All companies') : count === 1 ? selected[0] : `${count} companies`;

  return (
    <div className="picker" ref={rootRef}>
      <button
        type="button"
        className="ctrl picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {count > 0 ? <span className="picker-count">{count}</span> : null}
        <span className="picker-label">{label}</span>
        <span className="picker-caret">▾</span>
      </button>
      {open ? (
        <div className="picker-menu" role="listbox" aria-multiselectable="true">
          <input
            ref={inputRef}
            className="picker-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter companies…"
            aria-label="Filter companies"
          />
          <div className="picker-foot">
            <span className="picker-foot-count">{count > 0 ? `${count} selected` : emptyLabel ? 'None selected' : 'Showing all'}</span>
            {count > 0 ? (
              <button type="button" className="picker-foot-btn" onClick={() => onChange([])}>
                Clear
              </button>
            ) : null}
          </div>
          <div className="picker-list">
            {groups.map((g) => {
              const isOpen = autoExpand || expanded.has(g.key);
              return (
              <div key={g.key} role="group" aria-label={g.label}>
                <button
                  type="button"
                  className="picker-group"
                  aria-expanded={isOpen}
                  onClick={() => toggleGroup(g.key)}
                >
                  <span>
                    <span className="picker-group-caret">{isOpen ? '▾' : '▸'}</span> {g.label}
                  </span>
                  <span className="picker-group-n">{g.items.length}</span>
                </button>
                {isOpen && g.items.map((c) => {
                  const on = selSet.has(c.name);
                  return (
                    <button
                      type="button"
                      key={c.name}
                      className={`picker-opt${on ? ' sel' : ''}`}
                      role="option"
                      aria-selected={on}
                      onClick={() => toggle(c.name)}
                    >
                      <span className={`picker-check${on ? ' on' : ''}`}>{on ? '✓' : ''}</span>
                      <Avatar company={c.name} logo={c.logo} />
                      <span className="picker-opt-name">{c.name}</span>
                    </button>
                  );
                })}
              </div>
              );
            })}
            {shown === 0 ? <div className="picker-empty">No match</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Avatar({ company, logo }: { company: string; logo: string | null }) {
  if (logo) return <img className="ico" src={logo} alt="" />;
  const { ch, hue } = monogram(company);
  return (
    <span className="ico mono-ico" style={{ background: `hsl(${hue},36%,42%)` }}>
      {ch}
    </span>
  );
}
