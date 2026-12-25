import type { DifficultyLevel, GsPaper, RelevanceLevel } from './types';

export const COLORS = {
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  ink: '#0F172A',
  inkSoft: '#334155',
  muted: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  primary: '#0F172A',
  primarySoft: '#1E293B',
  accent: '#059669',
  accentHover: '#047857',
  accentSoft: '#ECFDF5',
  accentBorder: '#A7F3D0',
  accentText: '#065F46',
  indigo: '#4F46E5',
  indigoSoft: '#EEF2FF',
  indigoBorder: '#C7D2FE',
  indigoText: '#3730A3',
  blueSoft: '#EFF6FF',
  blueBorder: '#BFDBFE',
  blueText: '#1D4ED8',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  amberBorder: '#FDE68A',
  amberText: '#92400E',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  redBorder: '#FECACA',
  redText: '#991B1B',
};

export const GS_BADGE_STYLES: Record<
  GsPaper,
  { bg: string; border: string; text: string; bar: string }
> = {
  'GS-I': { bg: '#FEF3C7', border: '#FCD34D', text: '#92400E', bar: '#D97706' },
  'GS-II': { bg: '#DBEAFE', border: '#93C5FD', text: '#1E40AF', bar: '#2563EB' },
  'GS-III': { bg: '#D1FAE5', border: '#6EE7B7', text: '#065F46', bar: '#059669' },
  'GS-IV': { bg: '#F3E8FF', border: '#D8B4FE', text: '#6B21A8', bar: '#7C3AED' },
  Prelims: { bg: '#FCE7F3', border: '#F9A8D4', text: '#9D174D', bar: '#DB2777' },
};

export const DIFFICULTY_STYLES: Record<
  DifficultyLevel,
  { bg: string; border: string; text: string }
> = {
  Easy: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' },
  Moderate: { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' },
  Hard: { bg: '#FEF2F2', border: '#FECACA', text: '#991B1B' },
};

export const RELEVANCE_STYLES: Record<
  RelevanceLevel,
  { bg: string; border: string; text: string }
> = {
  High: { bg: '#ECFDF5', border: '#6EE7B7', text: '#065F46' },
  Medium: { bg: '#EFF6FF', border: '#93C5FD', text: '#1E40AF' },
  Low: { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' },
};
