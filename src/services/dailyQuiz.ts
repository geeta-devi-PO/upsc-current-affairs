import { Platform } from 'react-native';
import type {
  AspirantProfile,
  DailyQuizResult,
  HtArticle,
  LeaderboardEntry,
  QuizQuestion,
} from '../types';
import { getDefaultProxyBaseUrl } from './htNews';
import { generateUpscQuiz } from './quizGenerator';

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyQuizDateMeta(): {
  todayKey: string;
  todayLabel: string;
  prevKey: string;
  prevLabel: string;
} {
  const now = new Date();
  const prev = new Date(now);
  prev.setDate(now.getDate() - 1);

  return {
    todayKey: formatDateKey(now),
    todayLabel: now.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    prevKey: formatDateKey(prev),
    prevLabel: prev.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  };
}

/**
 * Selects articles from the previous calendar day first. If fewer than 5 exist
 * (for example before a full day of RSS is synced), supplements cleanly with the
 * newest high-relevance articles so the Daily Quiz always has 5 solid questions.
 */
export function selectPreviousDayArticles(articles: HtArticle[], limit = 5): {
  selected: HtArticle[];
  exactPrevDayCount: number;
} {
  const { prevKey } = getDailyQuizDateMeta();
  const relevant = articles.filter((a) => a.isUpscRelevant);
  const pool = relevant.length >= limit ? relevant : articles;

  const exactPrev = pool
    .filter((a) => formatDateKey(new Date(a.publishedTs)) === prevKey)
    .sort((a, b) => b.upscScore - a.upscScore);

  const used = new Set(exactPrev.map((a) => a.id));
  const fallback = [...pool]
    .filter((a) => !used.has(a.id))
    .sort((a, b) => b.publishedTs - a.publishedTs || b.upscScore - a.upscScore);

  const selected = [...exactPrev, ...fallback].slice(0, Math.max(limit, exactPrev.length));
  return {
    selected,
    exactPrevDayCount: exactPrev.length,
  };
}

export function buildPreviousDayDailyQuiz(articles: HtArticle[], count = 5): {
  questions: QuizQuestion[];
  sourceArticles: HtArticle[];
  exactPrevDayCount: number;
  prevLabel: string;
  todayKey: string;
} {
  const { prevLabel, todayKey } = getDailyQuizDateMeta();
  const { selected, exactPrevDayCount } = selectPreviousDayArticles(articles, count);
  const questions = generateUpscQuiz(selected, count, 'All', 'Mixed', true);
  return {
    questions,
    sourceArticles: selected,
    exactPrevDayCount,
    prevLabel,
    todayKey,
  };
}

// Deterministic hash so the daily benchmark cohort stays stable across refreshes
function seededNumber(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const BENCHMARK_PROFILES = [
  { name: 'Aarav Kulkarni', state: 'Maharashtra' },
  { name: 'Ananya Sharma', state: 'Delhi' },
  { name: 'Rohan Deshmukh', state: 'Maharashtra' },
  { name: 'Priya Nair', state: 'Kerala' },
  { name: 'Siddharth Verma', state: 'Uttar Pradesh' },
  { name: 'Meera Iyer', state: 'Tamil Nadu' },
  { name: 'Vikram Singh', state: 'Rajasthan' },
  { name: 'Kavya Reddy', state: 'Telangana' },
  { name: 'Arjun Mukherjee', state: 'West Bengal' },
  { name: 'Neha Choudhary', state: 'Bihar' },
  { name: 'Aditya Joshi', state: 'Uttarakhand' },
  { name: 'Sneha Patnaik', state: 'Odisha' },
  { name: 'Harshvardhan Rao', state: 'Karnataka' },
  { name: 'Ishita Banerjee', state: 'West Bengal' },
  { name: 'Karan Malhotra', state: 'Punjab' },
  { name: 'Divya Tiwari', state: 'Madhya Pradesh' },
  { name: 'Nikhil Gupta', state: 'Uttar Pradesh' },
  { name: 'Pooja Kumari', state: 'Jharkhand' },
];

export interface GlobalLeaderboardSnapshot {
  entries: LeaderboardEntry[];
  userEntry: LeaderboardEntry | null;
  totalAspirants: number;
  averageScore: number;
  averagePct: number;
  percentile: number;
  isLiveBackend: boolean;
}

export function buildBenchmarkCohort(
  dateKey: string,
  totalQuestions: number
): Omit<LeaderboardEntry, 'rank'>[] {
  const safeTotal = Math.max(1, totalQuestions);
  return BENCHMARK_PROFILES.map((p, idx) => {
    const h = seededNumber(`${dateKey}-${p.name}-${idx}`);
    // Realistic distribution weighted toward 2..5 out of 5
    const scoreBucket = h % 100;
    const score =
      scoreBucket < 16
        ? safeTotal
        : scoreBucket < 46
          ? Math.max(0, safeTotal - 1)
          : scoreBucket < 76
            ? Math.max(0, safeTotal - 2)
            : scoreBucket < 92
              ? Math.max(0, safeTotal - 3)
              : Math.max(0, safeTotal - 4);
    const durationSec = 52 + (h % 165);
    const streak = 1 + (h % 28);
    return {
      playerId: `bench-${idx}`,
      name: p.name,
      state: p.state,
      score,
      total: safeTotal,
      accuracy: Math.round((score / safeTotal) * 100),
      durationSec,
      streak,
      isBenchmark: true,
    };
  });
}

export function computeDailyLeaderboard(params: {
  dateKey: string;
  totalQuestions: number;
  profile: AspirantProfile;
  userResult: DailyQuizResult | null;
  userStreak: number;
  serverEntries: Omit<LeaderboardEntry, 'rank'>[];
  isLiveBackend: boolean;
}): GlobalLeaderboardSnapshot {
  const {
    dateKey,
    totalQuestions,
    profile,
    userResult,
    userStreak,
    serverEntries,
    isLiveBackend,
  } = params;

  const byPlayer = new Map<string, Omit<LeaderboardEntry, 'rank'>>();

  // Start with deterministic peer benchmark cohort
  for (const b of buildBenchmarkCohort(dateKey, totalQuestions)) {
    byPlayer.set(b.playerId, b);
  }

  // Merge real submitted server entries
  for (const s of serverEntries) {
    if (s.playerId === profile.playerId) continue;
    byPlayer.set(s.playerId, { ...s, isBenchmark: false });
  }

  // Add current user if they completed today's quiz
  if (userResult && userResult.dateKey === dateKey) {
    byPlayer.set(profile.playerId, {
      playerId: profile.playerId,
      name: profile.name || 'You',
      state: profile.state || 'India',
      score: userResult.score,
      total: userResult.total,
      accuracy: userResult.accuracy,
      durationSec: Math.max(1, userResult.durationSec),
      streak: Math.max(1, userStreak),
      isCurrentUser: true,
      isBenchmark: false,
    });
  }

  const sorted = Array.from(byPlayer.values()).sort(
    (a, b) =>
      b.accuracy - a.accuracy ||
      b.score - a.score ||
      a.durationSec - b.durationSec ||
      b.streak - a.streak
  );

  const entries: LeaderboardEntry[] = sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  const userEntry = entries.find((e) => e.isCurrentUser) ?? null;

  const totalAspirants = entries.length;
  const averageScore =
    totalAspirants > 0
      ? Number(
          (
            entries.reduce((sum, e) => sum + e.score, 0) / totalAspirants
          ).toFixed(1)
        )
      : 0;
  const averagePct =
    totalAspirants > 0
      ? Math.round(
          entries.reduce((sum, e) => sum + e.accuracy, 0) / totalAspirants
        )
      : 0;

  const percentile = userEntry
    ? Math.max(
        1,
        Math.min(
          99,
          Math.round(((totalAspirants - userEntry.rank + 1) / totalAspirants) * 100)
        )
      )
    : 0;

  return {
    entries,
    userEntry,
    totalAspirants,
    averageScore,
    averagePct,
    percentile,
    isLiveBackend,
  };
}

export async function fetchRemoteLeaderboard(
  dateKey: string,
  proxyBaseUrl?: string
): Promise<{ entries: Omit<LeaderboardEntry, 'rank'>[]; ok: boolean }> {
  const base = (proxyBaseUrl ?? getDefaultProxyBaseUrl()).trim().replace(/\/$/, '');
  if (!base && Platform.OS !== 'web') {
    return { entries: [], ok: false };
  }
  try {
    const res = await fetch(
      `${base}/api/leaderboard?date=${encodeURIComponent(dateKey)}`
    );
    if (!res.ok) return { entries: [], ok: false };
    const json = (await res.json()) as {
      entries?: Omit<LeaderboardEntry, 'rank'>[];
    };
    return {
      entries: Array.isArray(json.entries) ? json.entries : [],
      ok: true,
    };
  } catch {
    return { entries: [], ok: false };
  }
}

export async function submitRemoteLeaderboardScore(params: {
  dateKey: string;
  profile: AspirantProfile;
  result: DailyQuizResult;
  streak: number;
  proxyBaseUrl?: string;
}): Promise<{ entries: Omit<LeaderboardEntry, 'rank'>[]; ok: boolean }> {
  const base = (params.proxyBaseUrl ?? getDefaultProxyBaseUrl())
    .trim()
    .replace(/\/$/, '');
  if (!base && Platform.OS !== 'web') {
    return { entries: [], ok: false };
  }
  try {
    const res = await fetch(`${base}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: params.dateKey,
        playerId: params.profile.playerId,
        name: params.profile.name,
        state: params.profile.state,
        score: params.result.score,
        total: params.result.total,
        durationSec: params.result.durationSec,
        streak: params.streak,
      }),
    });
    if (!res.ok) return { entries: [], ok: false };
    const json = (await res.json()) as {
      entries?: Omit<LeaderboardEntry, 'rank'>[];
    };
    return {
      entries: Array.isArray(json.entries) ? json.entries : [],
      ok: true,
    };
  } catch {
    return { entries: [], ok: false };
  }
}

