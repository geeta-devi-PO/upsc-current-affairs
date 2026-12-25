import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { User } from '@supabase/supabase-js';
import {
  signInWithGmail,
  signInWithGoogleOAuth,
  signUpWithGmail,
  upsertUpscProfile,
  type UpscCloudProfile,
} from '../services/upscAuth';
import { isSupabaseConfigured } from '../services/supabase';
import { COLORS, createButtonShadow } from '../theme';
import { EngageButton, SegmentedTabs } from './InteractiveButton';

interface GmailRankAuthCardProps {
  authUser: User | null;
  needsUsername: boolean;
  pendingScoreLabel?: string;
  compact?: boolean;
  onAuthenticated: (user: User, profile: UpscCloudProfile) => Promise<void>;
}

export default function GmailRankAuthCard({
  authUser,
  needsUsername,
  pendingScoreLabel,
  compact = false,
  onAuthenticated,
}: GmailRankAuthCardProps) {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [stateInput, setStateInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [tableMissing, setTableMissing] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.card}>
        <Text style={styles.lockIcon}>🔒</Text>
        <Text style={styles.title}>Global Rank Requires Supabase</Text>
        <Text style={styles.sub}>
          Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in your .env file to enable live Gmail accounts and global rankings.
        </Text>
      </View>
    );
  }

  async function handleCompleteUsername() {
    if (!authUser) return;
    setBusy(true);
    setError(null);
    setTableMissing(false);
    const resp = await upsertUpscProfile({
      userId: authUser.id,
      username,
      state: stateInput || 'India',
    });
    setBusy(false);
    if (resp.tableMissing) {
      setTableMissing(true);
      setError('Run the Supabase migration SQL to create upsc_profiles & upsc_daily_scores.');
      return;
    }
    if (resp.error || !resp.profile) {
      setError(resp.error ?? 'Could not save username.');
      return;
    }
    await onAuthenticated(authUser, resp.profile);
  }

  async function handleSubmitAuth() {
    setBusy(true);
    setError(null);
    setInfo(null);
    setTableMissing(false);

    if (mode === 'signup') {
      const resp = await signUpWithGmail({
        email,
        password,
        username,
        state: stateInput || 'India',
      });
      setBusy(false);
      if (resp.tableMissing) {
        setTableMissing(true);
        setError('Run supabase/migrations/20261226003000_upsc_leaderboard_schema.sql in Supabase SQL Editor.');
        return;
      }
      if (resp.needsEmailConfirmation) {
        setInfo(
          'Account created! Please check your Gmail inbox to verify your email, then sign in here to unlock your global rank.'
        );
        setMode('signin');
        return;
      }
      if (resp.error || !resp.user) {
        setError(resp.error ?? 'Could not create account.');
        return;
      }
      if (resp.profile) {
        await onAuthenticated(resp.user, resp.profile);
      } else {
        setInfo('Account created — please choose your leaderboard username below.');
      }
    } else {
      const resp = await signInWithGmail({ email, password });
      setBusy(false);
      if (resp.tableMissing) {
        setTableMissing(true);
        setError('Run supabase/migrations/20261226003000_upsc_leaderboard_schema.sql in Supabase SQL Editor.');
        return;
      }
      if (resp.error || !resp.user) {
        setError(resp.error ?? 'Could not sign in.');
        return;
      }
      if (resp.profile) {
        await onAuthenticated(resp.user, resp.profile);
      }
      // If profile missing, parent session state updates authUser -> renders username picker
    }
  }

  async function handleGoogle() {
    setGoogleBusy(true);
    setError(null);
    const resp = await signInWithGoogleOAuth();
    setGoogleBusy(false);
    if (resp.error) {
      setError(`${resp.error} (You can also sign up directly with your @gmail.com + password below.)`);
    }
  }

  // Step 2: Signed in (e.g. via Google or returning account) but username not chosen yet
  if (authUser && needsUsername) {
    return (
      <View style={styles.card}>
        <Text style={styles.eyebrow}>ONE LAST STEP</Text>
        <Text style={styles.title}>Choose Your Display Username</Text>
        <Text style={styles.sub}>
          Signed in as <Text style={styles.bold}>{authUser.email}</Text>. Your Gmail stays private — only this username is shown on the Global Leaderboard.
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Public Username *</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            placeholder="e.g. rahul_ias27 (3-20 chars)"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>State / City (Optional)</Text>
          <TextInput
            value={stateInput}
            onChangeText={setStateInput}
            placeholder="e.g. Delhi, Maharashtra"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
        </View>

        {error ? <Text style={styles.errBox}>{error}</Text> : null}
        {tableMissing ? (
          <Text style={styles.hintBox}>
            SQL file ready at: supabase/migrations/20261226003000_upsc_leaderboard_schema.sql
          </Text>
        ) : null}

        <EngageButton
          label="Save Username & View Global Rank →"
          icon="🏆"
          variant="emerald"
          size="lg"
          fullWidth
          loading={busy}
          onPress={() => void handleCompleteUsername()}
        />
      </View>
    );
  }

  // Step 1: Guest gate
  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.lockHeader}>
        <View style={styles.lockBadge}>
          <Text style={styles.lockIcon}>🔒</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>GLOBAL RANKING LOCKED</Text>
          <Text style={styles.title}>
            {pendingScoreLabel
              ? `Save ${pendingScoreLabel} & Unlock Global Rank`
              : 'Sign In with Gmail for Global Rank'}
          </Text>
        </View>
      </View>

      <Text style={styles.sub}>
        You can take every quiz without logging in. To view your live Global Rank &amp; real peer leaderboard, create an account with your Gmail and choose a public username. Your Gmail stays completely private.
      </Text>

      <SegmentedTabs
        items={[
          { id: 'signup', label: 'Create Gmail Account', icon: '✨' },
          { id: 'signin', label: 'Sign In', icon: '🔑' },
        ]}
        activeId={mode}
        accentColor={COLORS.indigo}
        onSelect={(next) => {
          setMode(next);
          setError(null);
          setInfo(null);
        }}
      />

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Gmail Address *</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="yourname@gmail.com"
          placeholderTextColor="#94A3B8"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Password *</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Minimum 6 characters"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          style={styles.input}
        />
      </View>

      {mode === 'signup' ? (
        <View style={styles.rowFields}>
          <View style={[styles.fieldGroup, { flex: 1.2, minWidth: 150 }]}>
            <Text style={styles.label}>Public Username *</Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="e.g. aarav_upsc"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
          </View>
          <View style={[styles.fieldGroup, { flex: 1, minWidth: 130 }]}>
            <Text style={styles.label}>State / City</Text>
            <TextInput
              value={stateInput}
              onChangeText={setStateInput}
              placeholder="e.g. Delhi"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />
          </View>
        </View>
      ) : null}

      {error ? <Text style={styles.errBox}>{error}</Text> : null}
      {info ? <Text style={styles.infoBox}>{info}</Text> : null}
      {tableMissing ? (
        <Text style={styles.hintBox}>
          Run supabase/migrations/20261226003000_upsc_leaderboard_schema.sql in your Supabase SQL Editor to enable leaderboard tables.
        </Text>
      ) : null}

      <EngageButton
        label={
          mode === 'signup'
            ? 'Create Account & Reveal Global Rank →'
            : 'Sign In & Reveal Global Rank →'
        }
        icon="🏆"
        variant="emerald"
        size="lg"
        fullWidth
        loading={busy}
        onPress={() => void handleSubmitAuth()}
      />

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerTxt}>OR</Text>
        <View style={styles.dividerLine} />
      </View>

      <EngageButton
        label="Continue with Google"
        icon="G"
        variant="outline"
        size="md"
        fullWidth
        loading={googleBusy}
        onPress={() => void handleGoogle()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 12,
    borderWidth: 1.5,
    borderColor: COLORS.indigoBorder,
    ...createButtonShadow('rgba(79, 70, 229, 0.16)', 'md'),
  },
  cardCompact: { padding: 16, gap: 10 },
  lockHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lockBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.indigoSoft,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIcon: { fontSize: 18 },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.indigo,
  },
  title: { fontSize: 17.5, fontWeight: '800', color: COLORS.ink, lineHeight: 23 },
  sub: { fontSize: 12.5, color: COLORS.inkSoft, lineHeight: 18 },
  bold: { fontWeight: '800', color: COLORS.ink },
  fieldGroup: { gap: 4 },
  rowFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontSize: 11.5, fontWeight: '700', color: COLORS.ink },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
    backgroundColor: COLORS.surfaceMuted,
  },
  errBox: {
    backgroundColor: COLORS.redSoft,
    color: COLORS.redText,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  infoBox: {
    backgroundColor: COLORS.accentSoft,
    color: COLORS.accentText,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  hintBox: {
    backgroundColor: COLORS.amberSoft,
    color: COLORS.amberText,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 10,
    padding: 10,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerTxt: { fontSize: 10.5, fontWeight: '800', color: COLORS.muted },
});

