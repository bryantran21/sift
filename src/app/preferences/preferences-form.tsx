'use client';

import { useRef, useState, type ReactNode } from 'react';
import { INDUSTRIES, INDUSTRY_KEYS } from '../../data/industries';
import { LEVELS, LEVEL_KEYS, ROLES, ROLE_KEYS } from '../../data/roles';
import type { Preferences } from '../../lib/preferences';
import { CompanyChecklist, type CompanyOpt } from '../feed-filters';

export function PreferencesForm({
  initial,
  initialSkills,
  feedCompanies,
  companies,
}: {
  initial: Preferences;
  initialSkills: string[];
  feedCompanies: string[]; // the feed's company filter, offered as a starting point
  companies: CompanyOpt[];
}) {
  const [prefs, setPrefs] = useState(initial);
  const [skills, setSkills] = useState(initialSkills);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setPrefs((p) => ({ ...p, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError('');
    const ok = await fetch('/api/preferences', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(prefs),
    }).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) {
      window.location.assign('/?for=me');
      return;
    }
    setSaving(false);
    setError("Your preferences didn't save. Please try again.");
  };

  // Skills save right away (there's no draft of them), unlike the picks above.
  const sendSkills = async (init: RequestInit, failed: string) => {
    setError('');
    setReading(true);
    try {
      const res = await fetch('/api/resume', { method: 'POST', ...init });
      if (!res.ok) throw new Error();
      setSkills(((await res.json()) as { skills?: string[] }).skills ?? []);
    } catch {
      setError(failed);
    } finally {
      setReading(false);
    }
  };
  const upload = (file?: File) => {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    void sendSkills({ body }, "Couldn't read that PDF. You can paste the text in the fit finder instead.");
  };
  const removeSkill = (skill: string) =>
    void sendSkills(
      { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ skills: skills.filter((s) => s !== skill) }) },
      "That skill wasn't removed. Please try again.",
    );

  return (
    <div className="prefs">
      <Section title="Companies" hint="Always shown when the role fits, and ranked higher.">
        <div className="prefs-picker">
          <CompanyChecklist
            companies={companies}
            industry=""
            selected={prefs.companies}
            onChange={(v) => set('companies', v)}
            emptyLabel="Choose companies"
          />
        </div>
        {prefs.companies.length ? (
          <div className="chips">
            {prefs.companies.map((c) => (
              <RemovableChip key={c} label={c} onRemove={() => set('companies', prefs.companies.filter((x) => x !== c))} />
            ))}
          </div>
        ) : feedCompanies.length ? (
          <button type="button" className="rb-link" onClick={() => set('companies', feedCompanies)}>
            Use the {feedCompanies.length} from your feed filter
          </button>
        ) : null}
      </Section>

      <Section title="Industries" hint="Adds every company in these industries to your picks.">
        <Toggles keys={INDUSTRY_KEYS} labels={INDUSTRIES} on={prefs.industries} onChange={(v) => set('industries', v)} />
      </Section>

      <Section title="Roles">
        <Toggles keys={ROLE_KEYS} labels={ROLES} on={prefs.roles} onChange={(v) => set('roles', v)} />
      </Section>

      <Section title="Level" hint="Jobs that don't state a level are still included.">
        <Toggles keys={LEVEL_KEYS} labels={LEVELS} on={prefs.levels} onChange={(v) => set('levels', v)} />
      </Section>

      <Section title="Skills from your résumé" hint="Jobs that ask for more of these rank higher. Only the skills are stored, never the file.">
        {skills.length ? (
          <div className="chips">
            {skills.map((s) => (
              <RemovableChip key={s} label={s} disabled={reading} onRemove={() => removeSkill(s)} />
            ))}
          </div>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = ''; // let the same file be picked again
          }}
        />
        <button type="button" className="fit-btn ghost" disabled={reading} onClick={() => fileRef.current?.click()}>
          {reading ? 'Working…' : skills.length ? 'Replace with a new PDF' : 'Upload résumé PDF'}
        </button>
      </Section>

      {error ? <p className="auth-error">{error}</p> : null}
      <div className="prefs-save">
        <button type="button" className="fit-btn" disabled={saving} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save and see my jobs'}
        </button>
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="prefs-section">
      <h2>{title}</h2>
      {hint ? <p>{hint}</p> : null}
      {children}
    </section>
  );
}

function Toggles<T extends string>({
  keys,
  labels,
  on,
  onChange,
}: {
  keys: T[];
  labels: Record<T, string>;
  on: T[];
  onChange: (next: T[]) => void;
}) {
  return (
    <div className="chips">
      {keys.map((k) => {
        const active = on.includes(k);
        return (
          <button
            key={k}
            type="button"
            className="pick"
            aria-pressed={active}
            onClick={() => onChange(active ? on.filter((x) => x !== k) : [...on, k])}
          >
            {labels[k]}
          </button>
        );
      })}
    </div>
  );
}

function RemovableChip({ label, disabled, onRemove }: { label: string; disabled?: boolean; onRemove: () => void }) {
  return (
    <span className="chip">
      {label}{' '}
      <button type="button" className="chip-x" disabled={disabled} onClick={onRemove} aria-label={`Remove ${label}`}>
        ✕
      </button>
    </span>
  );
}
