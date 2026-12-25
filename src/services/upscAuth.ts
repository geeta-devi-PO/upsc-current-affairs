import { Platform } from 'react-native';
import type { User } from '@supabase/supabase-js';
import type { DailyQuizResult, LeaderboardEntry } from '../types';
import { isSupabaseConfigured, supabase } from './supabase';

export interface UpscCloudProfile {
  user_id: string;
  username: string;
  state: string;
}

export interface SupabaseLeaderboardResult {
  ok: boolean;
  entries: LeaderboardEntry[];
  tableMissing?: boolean;
  error?: string;
  syncedAt: string;
}

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(gmail\.com|googlemail\.com)$/i;
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;

export function validateGmailAddress(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!email) return 'Please enter your Gmail address.';
  if (!GMAIL_REGEX.test(email)) {
    return 'Please use a valid @gmail.com address to create your global ranking account.';
  }
  return null;
}

export function validateUsername(raw: string): string | null {
  const name = raw.trim();
  if (!name) return 'Please choose a username to show on the leaderboard.';
  if (!USERNAME_REGEX.test(name)) {
    return 'Username must be 3–20 characters (letters, numbers, or underscore only).';
  }
  return null;
}

function isMissingTableError(message?: string): boolean {
  if (!message) return false;
  return (
    message.includes('does not exist') ||
    message.includes('Could not find the table') ||
    message.includes('relation "public.upsc_')
  );
}

export async function fetchUpscProfile(userId: string): Promise<{
  profile: UpscCloudProfile | null;
  tableMissing?: boolean;
  error?: string;
}> {
  if (!supabase) return { profile: null, error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from('upsc_profiles')
    .select('user_id, username, state')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return {
      profile: null,
      tableMissing: isMissingTableError(error.message),
      error: error.message,
    };
  }
  return { profile: (data as UpscCloudProfile | null) ?? null };
}

export async function upsertUpscProfile(params: {
  userId: string;
  username: string;
  state: string;
}): Promise<{ profile: UpscCloudProfile | null; error?: string; tableMissing?: boolean }> {
  if (!supabase) return { profile: null, error: 'Supabase not configured' };
  const unameErr = validateUsername(params.username);
  if (unameErr) return { profile: null, error: unameErr };

  const cleanUsername = params.username.trim();
  const cleanState = params.state.trim() || 'India';

  const { data, error } = await supabase
    .from('upsc_profiles')
    .upsert(
      {
        user_id: params.userId,
        username: cleanUsername,
        state: cleanState,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select('user_id, username, state')
    .single();

  if (error) {
    if (error.code === '23505' || error.message.toLowerCase().includes('unique')) {
      return {
        profile: null,
        error: `Username "@${cleanUsername}" is already taken. Please pick another one.`,
      };
    }
    return {
      profile: null,
      tableMissing: isMissingTableError(error.message),
      error: error.message,
    };
  }

  // Keep denormalized username/state in sync on existing daily score rows
  await supabase
    .from('upsc_daily_scores')
    .update({ username: cleanUsername, state: cleanState })
    .eq('user_id', params.userId);

  return { profile: data as UpscCloudProfile };
}

export async function signUpWithGmail(params: {
  email: string;
  password: string;
  username: string;
  state: string;
}): Promise<{
  user: User | null;
  profile: UpscCloudProfile | null;
  needsEmailConfirmation?: boolean;
  tableMissing?: boolean;
  error?: string;
}> {
  if (!supabase) return { user: null, profile: null, error: 'Supabase not configured.' };

  const emailErr = validateGmailAddress(params.email);
  if (emailErr) return { user: null, profile: null, error: emailErr };
  const unameErr = validateUsername(params.username);
  if (unameErr) return { user: null, profile: null, error: unameErr };
  if (params.password.length < 6) {
    return { user: null, profile: null, error: 'Password must be at least 6 characters.' };
  }

  const email = params.email.trim().toLowerCase();
  const username = params.username.trim();
  const state = params.state.trim() || 'India';

  const { data, error } = await supabase.auth.signUp({
    email,
    password: params.password,
    options: {
      data: {
        app: 'upsc_prep_studio',
        username,
        state,
      },
    },
  });

  if (error) return { user: null, profile: null, error: error.message };
  if (!data.user) return { user: null, profile: null, error: 'Account creation failed.' };

  if (!data.session) {
    return {
      user: data.user,
      profile: null,
      needsEmailConfirmation: true,
    };
  }

  const profResp = await upsertUpscProfile({
    userId: data.user.id,
    username,
    state,
  });

  return {
    user: data.user,
    profile: profResp.profile,
    tableMissing: profResp.tableMissing,
    error: profResp.error,
  };
}

export async function signInWithGmail(params: {
  email: string;
  password: string;
}): Promise<{
  user: User | null;
  profile: UpscCloudProfile | null;
  tableMissing?: boolean;
  error?: string;
}> {
  if (!supabase) return { user: null, profile: null, error: 'Supabase not configured.' };
  const emailErr = validateGmailAddress(params.email);
  if (emailErr) return { user: null, profile: null, error: emailErr };
  if (!params.password) {
    return { user: null, profile: null, error: 'Please enter your password.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email.trim().toLowerCase(),
    password: params.password,
  });
  if (error) return { user: null, profile: null, error: error.message };
  if (!data.user) return { user: null, profile: null, error: 'Sign in failed.' };

  const profResp = await fetchUpscProfile(data.user.id);
  return {
    user: data.user,
    profile: profResp.profile,
    tableMissing: profResp.tableMissing,
    error: profResp.error,
  };
}

export async function signInWithGoogleOAuth(): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase not configured.' };
  if (Platform.OS !== 'web') {
    return {
      error:
        'Use Gmail + password sign-in on mobile, or enable Google OAuth deep-linking in app config.',
    };
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: { prompt: 'select_account' },
    },
  });
  return { error: error?.message };
}

export async function signOutUpscAccount(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function submitScoreToSupabase(params: {
  profile: UpscCloudProfile;
  result: DailyQuizResult;
  streak: number;
}): Promise<{ ok: boolean; tableMissing?: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };

  const total = Math.max(1, params.result.total);
  const score = Math.max(0, Math.min(total, params.result.score));
  const accuracy = Math.round((score / total) * 100);

  const { error } = await supabase.from('upsc_daily_scores').upsert(
    {
      user_id: params.profile.user_id,
      username: params.profile.username,
      state: params.profile.state || 'India',
      quiz_date: params.result.dateKey,
      score,
      total,
      accuracy,
      duration_sec: Math.max(1, Math.round(params.result.durationSec)),
      streak: Math.max(1, Math.round(params.streak)),
      submitted_at: params.result.completedAt || new Date().toISOString(),
    },
    { onConflict: 'user_id,quiz_date' }
  );

  if (error) {
    return {
      ok: false,
      tableMissing: isMissingTableError(error.message),
      error: error.message,
    };
  }
  return { ok: true };
}

interface RawScoreRow {
  user_id: string;
  username: string;
  state: string;
  quiz_date: string;
  score: number;
  total: number;
  accuracy: number;
  duration_sec: number;
  streak: number;
  submitted_at: string;
}

export async function fetchSupabaseLeaderboard(params: {
  dateKey: string;
  scope: 'today' | 'all';
  currentUserId: string;
}): Promise<SupabaseLeaderboardResult> {
  const syncedAt = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      entries: [],
      error: 'Supabase is not configured.',
      syncedAt,
    };
  }

  let query = supabase
    .from('upsc_daily_scores')
    .select('user_id, username, state, quiz_date, score, total, accuracy, duration_sec, streak, submitted_at');

  if (params.scope === 'today') {
    query = query.eq('quiz_date', params.dateKey);
  }

  const { data, error } = await query;

  if (error) {
    return {
      ok: false,
      entries: [],
      tableMissing: isMissingTableError(error.message),
      error: error.message,
      syncedAt,
    };
  }

  const rows = (data as RawScoreRow[]) ?? [];

  let aggregated: (Omit<LeaderboardEntry, 'rank'> & { submittedAt: string })[];
  if (params.scope === 'all') {
    const byUser = new Map<
      string,
      Omit<LeaderboardEntry, 'rank'> & { submittedAt: string }
    >();
    for (const r of rows) {
      const existing = byUser.get(r.user_id);
      if (!existing) {
        byUser.set(r.user_id, {
          playerId: r.user_id,
          name: r.username,
          state: r.state || 'India',
          score: r.score,
          total: r.total,
          accuracy: Math.round((r.score / Math.max(1, r.total)) * 100),
          durationSec: r.duration_sec,
          streak: r.streak,
          daysPlayed: 1,
          isCurrentUser: r.user_id === params.currentUserId,
          submittedAt: r.submitted_at,
        });
      } else {
        existing.name = r.username;
        existing.state = r.state || existing.state;
        existing.score += r.score;
        existing.total += r.total;
        existing.accuracy = Math.round(
          (existing.score / Math.max(1, existing.total)) * 100
        );
        existing.durationSec += r.duration_sec;
        existing.streak = Math.max(existing.streak, r.streak);
        existing.daysPlayed = (existing.daysPlayed ?? 1) + 1;
        if (r.submitted_at > existing.submittedAt) {
          existing.submittedAt = r.submitted_at;
        }
      }
    }
    aggregated = Array.from(byUser.values());
  } else {
    aggregated = rows.map((r) => ({
      playerId: r.user_id,
      name: r.username,
      state: r.state || 'India',
      score: r.score,
      total: r.total,
      accuracy: r.accuracy,
      durationSec: r.duration_sec,
      streak: r.streak,
      isCurrentUser: r.user_id === params.currentUserId,
      submittedAt: r.submitted_at,
    }));
  }

  aggregated.sort(
    (a, b) =>
      b.accuracy - a.accuracy ||
      b.score - a.score ||
      a.durationSec - b.durationSec ||
      a.submittedAt.localeCompare(b.submittedAt)
  );

  const entries: LeaderboardEntry[] = aggregated.map((item, idx) => ({
    playerId: item.playerId,
    name: item.name,
    state: item.state,
    score: item.score,
    total: item.total,
    accuracy: item.accuracy,
    durationSec: item.durationSec,
    streak: item.streak,
    daysPlayed: item.daysPlayed,
    isCurrentUser: item.isCurrentUser,
    rank: idx + 1,
  }));

  return { ok: true, entries, syncedAt };
}

export function subscribeToLeaderboardChanges(onChange: () => void): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel('upsc_daily_scores_live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'upsc_daily_scores' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

