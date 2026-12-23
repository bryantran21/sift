import type { Category, Seniority } from '../types';

// Labels for the role types and levels a job is classified into. No other imports, so
// client components can use them cheaply.
export type Role = Exclude<Category, 'other'>;

export const ROLES: Record<Role, string> = {
  'swe-general': 'Software engineering',
  'swe-infra': 'Infrastructure',
  'ml-engineering': 'ML engineering',
  'ml-research': 'ML research',
  data: 'Data',
  'quant-dev': 'Quant development',
  'quant-research': 'Quant research',
  'quant-trading': 'Quant trading',
};
export const ROLE_KEYS = Object.keys(ROLES) as Role[];

export type Level = Exclude<Seniority, 'unknown'>;

export const LEVELS: Record<Level, string> = {
  intern: 'Intern',
  'new-grad': 'New grad',
  mid: 'Mid-level',
  senior: 'Senior',
  'staff+': 'Staff+',
};
export const LEVEL_KEYS = Object.keys(LEVELS) as Level[];
