import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { COLORS, createButtonShadow } from '../theme';

export type EngageButtonVariant =
  | 'sky'
  | 'emerald'
  | 'indigo'
  | 'amber'
  | 'dark'
  | 'outline'
  | 'ghostLight'
  | 'softIndigo'
  | 'softEmerald'
  | 'softAmber'
  | 'dangerSoft';

interface EngageButtonProps {
  label: string;
  icon?: string;
  variant?: EngageButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_CONFIG: Record<
  EngageButtonVariant,
  {
    bg: string;
    bgHover: string;
    text: string;
    border: string;
    borderTop?: string;
    shadowColor: string;
    shadowStrength: 'soft' | 'md' | 'glow';
  }
> = {
  sky: {
    bg: '#0284C7',
    bgHover: '#0369A1',
    text: '#FFFFFF',
    border: '#0369A1',
    borderTop: 'rgba(255,255,255,0.34)',
    shadowColor: 'rgba(2, 132, 199, 0.45)',
    shadowStrength: 'glow',
  },
  emerald: {
    bg: '#059669',
    bgHover: '#047857',
    text: '#FFFFFF',
    border: '#047857',
    borderTop: 'rgba(255,255,255,0.34)',
    shadowColor: 'rgba(5, 150, 105, 0.45)',
    shadowStrength: 'glow',
  },
  indigo: {
    bg: '#4F46E5',
    bgHover: '#4338CA',
    text: '#FFFFFF',
    border: '#4338CA',
    borderTop: 'rgba(255,255,255,0.34)',
    shadowColor: 'rgba(79, 70, 229, 0.45)',
    shadowStrength: 'glow',
  },
  amber: {
    bg: '#D97706',
    bgHover: '#B45309',
    text: '#FFFFFF',
    border: '#B45309',
    borderTop: 'rgba(255,255,255,0.36)',
    shadowColor: 'rgba(217, 119, 6, 0.42)',
    shadowStrength: 'md',
  },
  dark: {
    bg: '#0F172A',
    bgHover: '#1E293B',
    text: '#FFFFFF',
    border: '#1E293B',
    borderTop: 'rgba(255,255,255,0.2)',
    shadowColor: 'rgba(15, 23, 42, 0.36)',
    shadowStrength: 'md',
  },
  outline: {
    bg: '#FFFFFF',
    bgHover: '#F1F5F9',
    text: COLORS.ink,
    border: '#CBD5E1',
    shadowColor: 'rgba(15, 23, 42, 0.08)',
    shadowStrength: 'soft',
  },
  ghostLight: {
    bg: 'rgba(255,255,255,0.12)',
    bgHover: 'rgba(255,255,255,0.22)',
    text: '#FFFFFF',
    border: 'rgba(255,255,255,0.34)',
    shadowColor: 'rgba(0,0,0,0.14)',
    shadowStrength: 'soft',
  },
  softIndigo: {
    bg: '#EEF2FF',
    bgHover: '#E0E7FF',
    text: '#3730A3',
    border: '#C7D2FE',
    shadowColor: 'rgba(79, 70, 229, 0.14)',
    shadowStrength: 'soft',
  },
  softEmerald: {
    bg: '#ECFDF5',
    bgHover: '#D1FAE5',
    text: '#065F46',
    border: '#A7F3D0',
    shadowColor: 'rgba(5, 150, 105, 0.16)',
    shadowStrength: 'soft',
  },
  softAmber: {
    bg: '#FFFBEB',
    bgHover: '#FEF3C7',
    text: '#92400E',
    border: '#FDE68A',
    shadowColor: 'rgba(217, 119, 6, 0.15)',
    shadowStrength: 'soft',
  },
  dangerSoft: {
    bg: '#FEF2F2',
    bgHover: '#FEE2E2',
    text: '#991B1B',
    border: '#FECACA',
    shadowColor: 'rgba(220, 38, 38, 0.14)',
    shadowStrength: 'soft',
  },
};

export function EngageButton({
  label,
  icon,
  variant = 'emerald',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  onPress,
  style,
}: EngageButtonProps) {
  const [hovered, setHovered] = useState(false);
  const cfg = VARIANT_CONFIG[variant];

  const sizeStyle =
    size === 'lg'
      ? styles.btnLg
      : size === 'sm'
        ? styles.btnSm
        : styles.btnMd;
  const textSize =
    size === 'lg'
      ? styles.btnTextLg
      : size === 'sm'
        ? styles.btnTextSm
        : styles.btnTextMd;

  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.btnBase,
        sizeStyle,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: hovered && !isDisabled ? cfg.bgHover : cfg.bg,
          borderColor: cfg.border,
          borderTopColor: cfg.borderTop ?? cfg.border,
          opacity: isDisabled ? 0.48 : pressed ? 0.94 : 1,
          transform: [
            { scale: pressed && !isDisabled ? 0.965 : 1 },
            { translateY: hovered && !pressed && !isDisabled ? -1.5 : 0 },
          ],
        },
        !isDisabled && createButtonShadow(cfg.shadowColor, cfg.shadowStrength),
        Platform.OS === 'web' && ({ cursor: isDisabled ? 'not-allowed' : 'pointer', transition: 'transform 140ms ease, background-color 140ms ease, box-shadow 140ms ease' } as ViewStyle),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={cfg.text} />
      ) : (
        <View style={styles.btnContent}>
          {icon ? <Text style={[styles.btnIcon, textSize]}>{icon}</Text> : null}
          <Text style={[styles.btnText, textSize, { color: cfg.text }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

interface FilterChipProps {
  label: string;
  active: boolean;
  accentColor?: string;
  dotColor?: string;
  badgeCount?: number;
  icon?: string;
  compact?: boolean;
  onPress: () => void;
}

export function FilterChip({
  label,
  active,
  accentColor = COLORS.primary,
  dotColor,
  badgeCount,
  icon,
  compact = false,
  onPress,
}: FilterChipProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.chipBase,
        compact ? styles.chipCompact : styles.chipRegular,
        {
          backgroundColor: active
            ? accentColor
            : hovered
              ? '#F1F5F9'
              : '#FFFFFF',
          borderColor: active
            ? accentColor
            : hovered
              ? '#94A3B8'
              : COLORS.borderStrong,
          borderTopColor: active ? 'rgba(255,255,255,0.28)' : hovered ? '#94A3B8' : COLORS.borderStrong,
          transform: [
            { scale: pressed ? 0.96 : 1 },
            { translateY: hovered && !pressed ? -1 : 0 },
          ],
        },
        active && createButtonShadow(accentColor, 'md'),
        Platform.OS === 'web' && ({ cursor: 'pointer', transition: 'transform 130ms ease, background-color 130ms ease, border-color 130ms ease, box-shadow 130ms ease' } as ViewStyle),
      ]}
    >
      {dotColor ? (
        <View
          style={[
            styles.chipDot,
            { backgroundColor: active ? '#FFFFFF' : dotColor },
          ]}
        />
      ) : null}
      {icon ? <Text style={styles.chipIcon}>{icon}</Text> : null}
      <Text
        style={[
          compact ? styles.chipTextCompact : styles.chipTextRegular,
          { color: active ? '#FFFFFF' : COLORS.inkSoft },
          active && { fontWeight: '800' },
        ]}
      >
        {label}
      </Text>
      {badgeCount !== undefined ? (
        <View
          style={[
            styles.chipCount,
            {
              backgroundColor: active
                ? 'rgba(255,255,255,0.24)'
                : '#E2E8F0',
            },
          ]}
        >
          <Text
            style={[
              styles.chipCountText,
              { color: active ? '#FFFFFF' : '#334155' },
            ]}
          >
            {badgeCount}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  icon?: string;
  badge?: string | number;
}

interface SegmentedTabsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  activeId: T;
  accentColor: string;
  onSelect: (id: T) => void;
}

export function SegmentedTabs<T extends string>({
  items,
  activeId,
  accentColor,
  onSelect,
}: SegmentedTabsProps<T>) {
  return (
    <View style={styles.segWrap}>
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <Pressable
            key={item.id}
            onPress={() => onSelect(item.id)}
            style={({ pressed }) => [
              styles.segItem,
              active && {
                backgroundColor: accentColor,
                borderColor: accentColor,
                borderTopColor: 'rgba(255,255,255,0.32)',
                ...createButtonShadow(accentColor, 'md'),
              },
              !active && { backgroundColor: 'transparent', borderColor: 'transparent' },
              { transform: [{ scale: pressed ? 0.96 : 1 }] },
              Platform.OS === 'web' && ({ cursor: 'pointer', transition: 'all 140ms ease' } as ViewStyle),
            ]}
          >
            {item.icon ? <Text style={styles.segIcon}>{item.icon}</Text> : null}
            <Text style={[styles.segText, active && styles.segTextActive]}>
              {item.label}
            </Text>
            {item.badge !== undefined ? (
              <View
                style={[
                  styles.segBadge,
                  active
                    ? { backgroundColor: 'rgba(255,255,255,0.24)' }
                    : { backgroundColor: '#CBD5E1' },
                ]}
              >
                <Text
                  style={[
                    styles.segBadgeText,
                    { color: active ? '#FFFFFF' : '#1E293B' },
                  ]}
                >
                  {item.badge}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  btnBase: {
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: { width: '100%' },
  btnSm: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  btnMd: { paddingHorizontal: 16, paddingVertical: 11 },
  btnLg: { paddingHorizontal: 20, paddingVertical: 14, borderRadius: 14 },
  btnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnIcon: { fontWeight: '700' },
  btnText: { fontWeight: '800', letterSpacing: 0.2 },
  btnTextSm: { fontSize: 12 },
  btnTextMd: { fontSize: 13 },
  btnTextLg: { fontSize: 14.5 },
  chipBase: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipRegular: { paddingHorizontal: 14, paddingVertical: 8 },
  chipCompact: { paddingHorizontal: 11, paddingVertical: 6 },
  chipDot: { width: 8, height: 8, borderRadius: 999 },
  chipIcon: { fontSize: 12 },
  chipTextRegular: { fontSize: 12.5, fontWeight: '700' },
  chipTextCompact: { fontSize: 11.5, fontWeight: '700' },
  chipCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    minWidth: 18,
    alignItems: 'center',
  },
  chipCountText: { fontSize: 10.5, fontWeight: '800' },
  segWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#E2E8F0',
    padding: 4,
    borderRadius: 14,
    gap: 4,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  segItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  segIcon: { fontSize: 12.5 },
  segText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  segTextActive: { color: '#FFFFFF', fontWeight: '800' },
  segBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  segBadgeText: { fontSize: 10.5, fontWeight: '800' },
});

