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

export type LeaderboardStorageKind =
  | 'upstash-redis'
  | 'local-disk'
  | 'memory-ephemeral'
  | 'offline';

export type LeaderboardScope = 'today' | 'all';

export interface RemoteLeaderboardResponse {
  ok: boolean;
  entries: Omit<LeaderboardEntry, 'rank'>[];
  storage: LeaderboardStorageKind;
  syncedAt: string | null;
  error?: string;
}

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
 * Selects articles from the previous calendar day first. If fewer than `limit` exist
 * in the current cache/feed, supplements cleanly with the newest high-relevance
 * articles so the Daily Quiz always stays playable.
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

export interface GlobalLeaderboardSnapshot {
  entries: LeaderboardEntry[];
  userEntry: LeaderboardEntry | null;
  totalAspirants: number;
  averageScore: number;
  averagePct: number;
  percentile: number;
  storage: LeaderboardStorageKind;
  syncedAt: string | null;
}

/**
 * Ranks strictly REAL user submissions (zero simulated/benchmark peers).
 */
export function computeRealLeaderboard(params: {
  dateKey: string;
  scope: LeaderboardScope;
  profile: AspirantProfile;
  userResult: DailyQuizResult | null;
  userStreak: number;
  serverEntries: Omit<LeaderboardEntry, 'rank'>[];
  storage: LeaderboardStorageKind;
  syncedAt: string | null;
}): GlobalLeaderboardSnapshot {
  const {
    dateKey,
    scope,
    profile,
    userResult,
    userStreak,
    serverEntries,
    storage,
    syncedAt,
  } = params;

  const byPlayer = new Map<string, Omit<LeaderboardEntry, 'rank'>>();

  for (const s of serverEntries) {
    byPlayer.set(s.playerId, {
      ...s,
      isCurrentUser: s.playerId === profile.playerId,
    });
  }

  // Ensure current user's real completed quiz appears immediately even before remote sync finishes
  if (
    userResult &&
    userResult.dateKey === dateKey &&
    (scope === 'today' || !byPlayer.has(profile.playerId))
  ) {
    byPlayer.set(profile.playerId, {
      playerId: profile.playerId,
      name: profile.name || 'UPSC Aspirant',
      state: profile.state || 'India',
      score: userResult.score,
      total: userResult.total,
      accuracy: userResult.accuracy,
      durationSec: Math.max(1, userResult.durationSec),
      streak: Math.max(1, userStreak),
      isCurrentUser: true,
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
          100,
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
    storage,
    syncedAt,
  };
}

export async function fetchRemoteLeaderboard(
  dateKey: string,
  scope: LeaderboardScope = 'today',
  proxyBaseUrl?: string
): Promise<RemoteLeaderboardResponse> {
  const base = (proxyBaseUrl ?? getDefaultProxyBaseUrl()).trim().replace(/\/$/, '');
  if (!base && Platform.OS !== 'web') {
    return {
      ok: false,
      entries: [],
      storage: 'offline',
      syncedAt: null,
      error: 'No backend URL configured on native device.',
    };
  }
  try {
    const res = await fetch(
      `${base}/api/leaderboard?date=${encodeURIComponent(dateKey)}&scope=${encodeURIComponent(scope)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) {
      return {
        ok: false,
        entries: [],
        storage: 'offline',
        syncedAt: null,
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      entries?: Omit<LeaderboardEntry, 'rank'>[];
      storage?: LeaderboardStorageKind;
      syncedAt?: string;
    };
    return {
      ok: true,
      entries: Array.isArray(json.entries) ? json.entries : [],
      storage: json.storage ?? 'memory-ephemeral',
      syncedAt: json.syncedAt ?? new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      entries: [],
      storage: 'offline',
      syncedAt: null,
      error: 'Could not reach /api/leaderboard',
    };
  }
}

export async function submitRemoteLeaderboardScore(params: {
  dateKey: string;
  profile: AspirantProfile;
  result: DailyQuizResult;
  streak: number;
  proxyBaseUrl?: string;
}): Promise<RemoteLeaderboardResponse> {
  const base = (params.proxyBaseUrl ?? getDefaultProxyBaseUrl())
    .trim()
    .replace(/\/$/, '');
  if (!base && Platform.OS !== 'web') {
    return {
      ok: false,
      entries: [],
      storage: 'offline',
      syncedAt: null,
    };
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
    if (!res.ok) {
      return {
        ok: false,
        entries: [],
        storage: 'offline',
        syncedAt: null,
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      entries?: Omit<LeaderboardEntry, 'rank'>[];
      storage?: LeaderboardStorageKind;
      syncedAt?: string;
    };
    return {
      ok: true,
      entries: Array.isArray(json.entries) ? json.entries : [],
      storage: json.storage ?? 'memory-ephemeral',
      syncedAt: json.syncedAt ?? new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      entries: [],
      storage: 'offline',
      syncedAt: null,
    };
  }
}
