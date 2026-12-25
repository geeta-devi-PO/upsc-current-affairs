import { Platform, type ViewStyle } from 'react-native';
import type { AppPillar, DifficultyLevel, GsPaper, RelevanceLevel } from './types';

export const COLORS = {
  bg: '#F3F6FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  ink: '#0F172A',
  inkSoft: '#334155',
  muted: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  primary: '#0F172A',
  primarySoft: '#1E293B',
  sky: '#0284C7',
  skyHover: '#0369A1',
  skySoft: '#E0F2FE',
  skyBorder: '#7DD3FC',
  skyText: '#075985',
  accent: '#059669',
  accentHover: '#047857',
  accentSoft: '#ECFDF5',
  accentBorder: '#A7F3D0',
  accentText: '#065F46',
  indigo: '#4F46E5',
  indigoHover: '#4338CA',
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

export const PILLAR_THEMES: Record<
  AppPillar,
  {
    color: string;
    darkBg: string;
    lightBorder: string;
    softText: string;
    glow: string;
    icon: string;
  }
> = {
  understand: {
    color: '#0284C7',
    darkBg: '#0C2D48',
    lightBorder: '#38BDF8',
    softText: '#E0F2FE',
    glow: 'rgba(14, 165, 233, 0.42)',
    icon: '📖',
  },
  practice: {
    color: '#4F46E5',
    darkBg: '#1E1B4B',
    lightBorder: '#818CF8',
    softText: '#E0E7FF',
    glow: 'rgba(99, 102, 241, 0.44)',
    icon: '🎯',
  },
  improve: {
    color: '#059669',
    darkBg: '#064E3B',
    lightBorder: '#34D399',
    softText: '#D1FAE5',
    glow: 'rgba(16, 185, 129, 0.42)',
    icon: '📈',
  },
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
  { bg: string; border: string; text: string; dot: string }
> = {
  Easy: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', dot: '#10B981' },
  Moderate: { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E', dot: '#F59E0B' },
  Hard: { bg: '#FEF2F2', border: '#FECACA', text: '#991B1B', dot: '#EF4444' },
};

export const RELEVANCE_STYLES: Record<
  RelevanceLevel,
  { bg: string; border: string; text: string }
> = {
  High: { bg: '#ECFDF5', border: '#6EE7B7', text: '#065F46' },
  Medium: { bg: '#EFF6FF', border: '#93C5FD', text: '#1E40AF' },
  Low: { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' },
};

export function createButtonShadow(color: string, strength: 'soft' | 'md' | 'glow' = 'md'): ViewStyle {
  if (Platform.OS === 'web') {
    const css =
      strength === 'soft'
        ? `0 2px 8px -2px ${color}`
        : strength === 'glow'
          ? `0 8px 22px -6px ${color}, 0 2px 6px -1px rgba(15, 23, 42, 0.14)`
          : `0 5px 14px -4px ${color}, 0 2px 4px -1px rgba(15, 23, 42, 0.08)`;
    return { boxShadow: css } as ViewStyle;
  }
  return {
    shadowColor: color.startsWith('rgba') ? '#0F172A' : color,
    shadowOffset: { width: 0, height: strength === 'soft' ? 2 : 4 },
    shadowOpacity: strength === 'soft' ? 0.12 : strength === 'glow' ? 0.34 : 0.22,
    shadowRadius: strength === 'soft' ? 4 : strength === 'glow' ? 10 : 6,
    elevation: strength === 'soft' ? 2 : strength === 'glow' ? 6 : 4,
  };
}
