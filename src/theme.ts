import type { GsPaper } from './types';

export const COLORS = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  ink: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  primary: '#0F172A',
  accent: '#059669',
  accentSoft: '#ECFDF5',
  accentText: '#065F46',
  amberSoft: '#FFFBEB',
  amberText: '#92400E',
  redSoft: '#FEF2F2',
  redText: '#991B1B',
};

export const GS_BADGE_STYLES: Record<
  GsPaper,
  { bg: string; border: string; text: string }
> = {
  'GS-I': { bg: '#FEF3C7', border: '#FDE68A', text: '#92400E' },
  'GS-II': { bg: '#DBEAFE', border: '#BFDBFE', text: '#1E40AF' },
  'GS-III': { bg: '#D1FAE5', border: '#A7F3D0', text: '#065F46' },
  'GS-IV': { bg: '#F3E8FF', border: '#E9D5FF', text: '#6B21A8' },
  Prelims: { bg: '#FCE7F3', border: '#FBCFE8', text: '#9D174D' },
};

