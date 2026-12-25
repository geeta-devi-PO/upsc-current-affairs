import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DifficultyLevel, GsPaper, RelevanceLevel } from '../types';
import {
  COLORS,
  DIFFICULTY_STYLES,
  GS_BADGE_STYLES,
  RELEVANCE_STYLES,
} from '../theme';

export function GsBadge({ paper }: { paper: GsPaper }) {
  const s = GS_BADGE_STYLES[paper];
  return (
    <View style={[styles.pill, { backgroundColor: s.bg, borderColor: s.border }]}>
      <Text style={[styles.pillText, { color: s.text }]}>{paper}</Text>
    </View>
  );
}

export function DifficultyBadge({ level }: { level: DifficultyLevel }) {
  const s = DIFFICULTY_STYLES[level];
  return (
    <View style={[styles.pill, { backgroundColor: s.bg, borderColor: s.border }]}>
      <Text style={[styles.pillText, { color: s.text }]}>{level}</Text>
    </View>
  );
}

export function RelevanceBadge({
  prefix,
  level,
}: {
  prefix: 'Prelims' | 'Mains';
  level: RelevanceLevel;
}) {
  const s = RELEVANCE_STYLES[level];
  return (
    <View style={[styles.pill, { backgroundColor: s.bg, borderColor: s.border }]}>
      <Text style={[styles.pillText, { color: s.text }]}>
        {prefix}: {level}
      </Text>
    </View>
  );
}

export function PyqBadge({ label = 'PYQ-Linked' }: { label?: string }) {
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: COLORS.indigoSoft, borderColor: COLORS.indigoBorder },
      ]}
    >
      <Text style={[styles.pillText, { color: COLORS.indigoText }]}>{label}</Text>
    </View>
  );
}

export function MasteryBadge({
  status,
}: {
  status: 'Needs Focus' | 'Developing' | 'Strong';
}) {
  const palette =
    status === 'Needs Focus'
      ? { bg: COLORS.redSoft, border: COLORS.redBorder, text: COLORS.redText }
      : status === 'Developing'
        ? { bg: COLORS.amberSoft, border: COLORS.amberBorder, text: COLORS.amberText }
        : { bg: COLORS.accentSoft, border: COLORS.accentBorder, text: COLORS.accentText };
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.pillText, { color: palette.text }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

