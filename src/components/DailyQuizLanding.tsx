import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { User } from '@supabase/supabase-js';
import type {
  DailyQuizResult,
  HtArticle,
  LeaderboardEntry,
  QuizQuestion,
} from '../types';
import { buildPreviousDayDailyQuiz } from '../services/dailyQuiz';
import {
  fetchSupabaseLeaderboard,
  signOutUpscAccount,
  submitScoreToSupabase,
  subscribeToLeaderboardChanges,
  upsertUpscProfile,
  type UpscCloudProfile,
} from '../services/upscAuth';
import { COLORS, createButtonShadow, PILLAR_THEMES } from '../theme';
import { DifficultyBadge, GsBadge, PyqBadge } from './PillBadges';
import { EngageButton, FilterChip } from './InteractiveButton';
import GmailRankAuthCard from './GmailRankAuthCard';

export interface LiveSupabaseRankInfo {
  rank: number | null;
  total: number;
  accuracy: number;
  username: string | null;
}

interface DailyQuizLandingProps {
  articles: HtArticle[];
  authUser: User | null;
  cloudProfile: UpscCloudProfile | null;
  existingResult: DailyQuizResult | null;
  streakDays: number;
  bookmarkedQuestionIds: Set<string>;
  onAuthenticated: (user: User, profile: UpscCloudProfile) => Promise<void>;
  onProfileUpdated: (profile: UpscCloudProfile) => void;
  onSignOut: () => Promise<void>;
  onToggleBookmarkQuestion: (q: QuizQuestion) => void;
  onCompleteDailyQuiz: (result: DailyQuizResult) => Promise<void>;
  onRankUpdate?: (info: LiveSupabaseRankInfo) => void;
  onEnterStudio: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function rankBadge(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

export default function DailyQuizLanding({
  articles,
  authUser,
  cloudProfile,
  existingResult,
  streakDays,
  bookmarkedQuestionIds,
  onAuthenticated,
  onProfileUpdated,
  onSignOut,
  onToggleBookmarkQuestion,
  onCompleteDailyQuiz,
  onRankUpdate,
  onEnterStudio,
}: DailyQuizLandingProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const builtQuiz = useMemo(
    () => buildPreviousDayDailyQuiz(articles, 5),
    [articles]
  );

  const [phase, setPhase] = useState<'quiz' | 'results'>(
    existingResult ? 'results' : 'quiz'
  );
  const [activeResult, setActiveResult] = useState<DailyQuizResult | null>(
    existingResult
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showReview, setShowReview] = useState(false);

  // Real Supabase leaderboard state
  const [boardScope, setBoardScope] = useState<'today' | 'all'>('today');
  const [boardFilter, setBoardFilter] = useState<'top10' | 'all'>('top10');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [tableMissing, setTableMissing] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  // Edit username/state for signed-in users
  const [editingProfile, setEditingProfile] = useState(false);
  const [usernameInput, setUsernameInput] = useState(cloudProfile?.username ?? '');
  const [stateInput, setStateInput] = useState(cloudProfile?.state ?? '');
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const isUnlocked = Boolean(authUser && cloudProfile);

  useEffect(() => {
    setUsernameInput(cloudProfile?.username ?? '');
    setStateInput(cloudProfile?.state ?? '');
  }, [cloudProfile]);

  useEffect(() => {
    if (existingResult && !activeResult) {
      setActiveResult(existingResult);
      setPhase('results');
    }
  }, [existingResult, activeResult]);

  useEffect(() => {
    if (phase !== 'quiz') return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  async function loadBoard(scopeOverride?: 'today' | 'all') {
    if (!authUser || !cloudProfile) return;
    const scopeToFetch = scopeOverride ?? boardScope;
    setRefreshing(true);
    setBoardError(null);
    const resp = await fetchSupabaseLeaderboard({
      dateKey: builtQuiz.todayKey,
      scope: scopeToFetch,
      currentUserId: authUser.id,
    });
    setRefreshing(false);
    if (resp.tableMissing) {
      setTableMissing(true);
      setBoardError('Run supabase/migrations/20261226003000_upsc_leaderboard_schema.sql in Supabase SQL Editor.');
      return;
    }
    if (!resp.ok) {
      setBoardError(resp.error ?? 'Could not fetch live Supabase rankings.');
      return;
    }
    setTableMissing(false);
    setEntries(resp.entries);
    setSyncedAt(resp.syncedAt);
  }

  // Initial fetch + Supabase Realtime live updates (only when authenticated)
  useEffect(() => {
    if (!isUnlocked) {
      setEntries([]);
      return;
    }
    void loadBoard(boardScope);
    const unsubscribe = subscribeToLeaderboardChanges(() => {
      void loadBoard(boardScope);
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnlocked, boardScope, builtQuiz.todayKey, authUser?.id]);

  // Auto-submit completed quiz whenever user signs in / creates username
  useEffect(() => {
    if (!isUnlocked || !cloudProfile || !activeResult) return;
    let cancelled = false;
    (async () => {
      const resp = await submitScoreToSupabase({
        profile: cloudProfile,
        result: activeResult,
        streak: Math.max(1, streakDays + 1),
      });
      if (cancelled) return;
      if (resp.tableMissing) {
        setTableMissing(true);
        setBoardError('Run supabase/migrations/20261226003000_upsc_leaderboard_schema.sql in Supabase SQL Editor.');
      } else if (resp.ok) {
        await loadBoard('today');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnlocked, cloudProfile?.user_id, cloudProfile?.username, activeResult?.completedAt]);

  const userEntry = useMemo(
    () => entries.find((e) => e.isCurrentUser) ?? null,
    [entries]
  );

  const averagePct = useMemo(() => {
    if (entries.length === 0) return 0;
    return Math.round(
      entries.reduce((sum, e) => sum + e.accuracy, 0) / entries.length
    );
  }, [entries]);

  const topPercent = useMemo(() => {
    if (!userEntry || entries.length === 0) return null;
    return Math.max(1, Math.ceil((userEntry.rank / entries.length) * 100));
  }, [userEntry, entries.length]);

  useEffect(() => {
    if (!onRankUpdate) return;
    onRankUpdate({
      rank: userEntry?.rank ?? null,
      total: entries.length,
      accuracy: activeResult?.accuracy ?? userEntry?.accuracy ?? 0,
      username: cloudProfile?.username ?? null,
    });
  }, [userEntry, entries.length, activeResult?.accuracy, cloudProfile?.username, onRankUpdate]);

  const visibleRows = useMemo(() => {
    if (boardFilter === 'all') return entries;
    const top10 = entries.slice(0, 10);
    if (userEntry && !top10.some((e) => e.playerId === userEntry.playerId)) {
      return [...top10, userEntry];
    }
    return top10;
  }, [entries, boardFilter, userEntry]);

  async function handleSubmitQuiz() {
    const total = builtQuiz.questions.length;
    if (total === 0) {
      onEnterStudio();
      return;
    }
    const score = builtQuiz.questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const accuracy = Math.round((score / total) * 100);
    const result: DailyQuizResult = {
      dateKey: builtQuiz.todayKey,
      sourceDateLabel: builtQuiz.prevLabel,
      score,
      total,
      accuracy,
      durationSec: Math.max(1, elapsedSec),
      completedAt: new Date().toISOString(),
      answers,
      questions: builtQuiz.questions,
    };
    setActiveResult(result);
    setPhase('results');
    await onCompleteDailyQuiz(result);

    if (cloudProfile) {
      const resp = await submitScoreToSupabase({
        profile: cloudProfile,
        result,
        streak: Math.max(1, streakDays + 1),
      });
      if (resp.ok) {
        setBoardScope('today');
        await loadBoard('today');
      } else if (resp.tableMissing) {
        setTableMissing(true);
        setBoardError('Run supabase/migrations/20261226003000_upsc_leaderboard_schema.sql in Supabase SQL Editor.');
      }
    }
  }

  async function handleSaveProfileEdit() {
    if (!authUser) return;
    setSavingProfile(true);
    setProfileErr(null);
    const resp = await upsertUpscProfile({
      userId: authUser.id,
      username: usernameInput,
      state: stateInput || 'India',
    });
    setSavingProfile(false);
    if (resp.error || !resp.profile) {
      setProfileErr(resp.error ?? 'Could not update username.');
      return;
    }
    onProfileUpdated(resp.profile);
    setEditingProfile(false);
    await loadBoard(boardScope);
  }

  async function handleSignOutClick() {
    await signOutUpscAccount();
    setEntries([]);
    setEditingProfile(false);
    await onSignOut();
  }

  async function handleShareQuiz() {
    const rankStr =
      userEntry && isUnlocked
        ? `Rank #${userEntry.rank}/${entries.length} as @${cloudProfile?.username} (${userEntry.accuracy}%)`
        : 'Take today’s challenge free — sign in with Gmail for live Global Rank';
    const url =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.href
        : 'https://www.hindustantimes.com/';
    const message = `UPSC Daily Current Affairs Quiz (${builtQuiz.prevLabel}) — ${rankStr}! Compete here: ${url}`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      setShareNotice('Invite message copied — share with friends to compete live!');
      setTimeout(() => setShareNotice(null), 3000);
      return;
    }
    await Share.share({ message, title: 'UPSC Daily Quiz Global Challenge' });
  }

  function handleRetake() {
    setAnswers({});
    setCurrentIndex(0);
    setElapsedSec(0);
    setShowReview(false);
    setPhase('quiz');
  }

  function renderGlobalPanel(expandedMode: boolean) {
    // Gate Global Rank behind Gmail account + chosen username
    if (!isUnlocked) {
      return (
        <GmailRankAuthCard
          authUser={authUser}
          needsUsername={Boolean(authUser && !cloudProfile)}
          pendingScoreLabel={
            activeResult ? `${activeResult.score}/${activeResult.total}` : undefined
          }
          compact={!expandedMode}
          onAuthenticated={onAuthenticated}
        />
      );
    }

    const rows = expandedMode ? visibleRows : entries.slice(0, 6);

    return (
      <View style={styles.boardCard}>
        <View style={styles.boardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.boardEyebrow}>REAL SUPABASE GLOBAL DASHBOARD</Text>
            <Text style={styles.boardTitle}>
              {boardScope === 'today' ? 'Today’s Live Ranking' : 'All-Time Live Ranking'}
            </Text>
          </View>
          <View style={styles.liveBadge}>
            <Text style={styles.liveBadgeText}>● Live</Text>
          </View>
        </View>

        <View style={styles.boardStatsRow}>
          <View style={styles.boardMiniStat}>
            <Text style={styles.boardMiniNum}>
              {userEntry ? `#${userEntry.rank}` : '—'}
            </Text>
            <Text style={styles.boardMiniLbl}>Your Rank</Text>
          </View>
          <View style={styles.boardMiniStat}>
            <Text style={styles.boardMiniNum}>{entries.length}</Text>
            <Text style={styles.boardMiniLbl}>Real Users</Text>
          </View>
          <View style={styles.boardMiniStat}>
            <Text style={styles.boardMiniNum}>
              {entries.length > 0 ? `${averagePct}%` : '—'}
            </Text>
            <Text style={styles.boardMiniLbl}>Global Avg</Text>
          </View>
        </View>

        <View style={styles.boardFilterRow}>
          <FilterChip
            label="Today"
            active={boardScope === 'today'}
            accentColor={COLORS.indigo}
            compact
            onPress={() => setBoardScope('today')}
          />
          <FilterChip
            label="All-Time"
            active={boardScope === 'all'}
            accentColor={COLORS.primary}
            compact
            onPress={() => setBoardScope('all')}
          />
          <EngageButton
            label={refreshing ? 'Syncing' : 'Refresh'}
            icon="↻"
            variant="softIndigo"
            size="sm"
            loading={refreshing}
            onPress={() => void loadBoard()}
          />
          <EngageButton
            label="Invite"
            icon="📤"
            variant="softEmerald"
            size="sm"
            onPress={() => void handleShareQuiz()}
          />
        </View>

        {expandedMode && entries.length > 10 ? (
          <View style={styles.boardFilterRow}>
            <FilterChip
              label="Top 10"
              active={boardFilter === 'top10'}
              accentColor={COLORS.indigo}
              compact
              onPress={() => setBoardFilter('top10')}
            />
            <FilterChip
              label={`All (${entries.length})`}
              active={boardFilter === 'all'}
              accentColor={COLORS.indigo}
              compact
              onPress={() => setBoardFilter('all')}
            />
          </View>
        ) : null}

        {boardError ? (
          <Text style={styles.errBanner}>{boardError}</Text>
        ) : null}
        {tableMissing ? (
          <Text style={styles.hintBanner}>
            Open Supabase SQL Editor for your POS billing project and run: supabase/migrations/20261226003000_upsc_leaderboard_schema.sql
          </Text>
        ) : null}
        {shareNotice ? <Text style={styles.shareBanner}>{shareNotice}</Text> : null}

        {rows.length === 0 && !boardError ? (
          <View style={styles.emptyBoard}>
            <Text style={styles.emptyBoardTitle}>No submissions yet today</Text>
            <Text style={styles.emptyBoardSub}>
              Complete today’s Daily Quiz to claim Rank #1 as @{cloudProfile?.username}!
            </Text>
          </View>
        ) : (
          <View style={styles.boardList}>
            {rows.map((entry) => {
              const isMe = Boolean(entry.isCurrentUser);
              return (
                <View
                  key={entry.playerId}
                  style={[styles.leaderRow, isMe && styles.leaderRowMe]}
                >
                  <View style={styles.rankCol}>
                    <Text
                      style={[
                        styles.rankText,
                        entry.rank <= 3 && { fontSize: 16 },
                        isMe && { color: COLORS.indigoText },
                      ]}
                    >
                      {rankBadge(entry.rank)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameLine}>
                      <Text
                        style={[styles.leaderName, isMe && { color: COLORS.indigoText }]}
                        numberOfLines={1}
                      >
                        @{entry.name}
                      </Text>
                      {isMe ? (
                        <View style={styles.youBadge}>
                          <Text style={styles.youBadgeText}>YOU</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.leaderMeta}>
                      {entry.state} · {formatClock(entry.durationSec)} · 🔥 {entry.streak}d
                      {entry.daysPlayed && entry.daysPlayed > 1
                        ? ` · ${entry.daysPlayed} days`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.scoreCol}>
                    <Text style={[styles.leaderScore, isMe && { color: COLORS.indigoText }]}>
                      {entry.score}/{entry.total}
                    </Text>
                    <Text style={styles.leaderPct}>{entry.accuracy}%</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.boardFooter}>
          <Text style={styles.boardFootnote}>
            Only public usernames shown — Gmail addresses stay private.
            {syncedAt ? ` · Synced ${new Date(syncedAt).toLocaleTimeString('en-IN')}` : ''}
          </Text>
          <View style={styles.accountLinks}>
            <Pressable onPress={() => setEditingProfile((v) => !v)}>
              <Text style={styles.linkText}>Edit @{cloudProfile?.username}</Text>
            </Pressable>
            <Pressable onPress={() => void handleSignOutClick()}>
              <Text style={[styles.linkText, { color: COLORS.redText }]}>Sign Out</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const currentQ = builtQuiz.questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const currentSelected = currentQ ? answers[currentQ.id] : undefined;
  const isCurrentBookmarked = currentQ
    ? bookmarkedQuestionIds.has(currentQ.id)
    : false;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Top Hero */}
        <View style={styles.topHeader}>
          <View style={{ flex: 1, minWidth: 230, gap: 4 }}>
            <View style={styles.eyebrowRow}>
              <View style={styles.liveDot} />
              <Text style={styles.topEyebrow}>
                DAILY QUIZ · BASED ON {builtQuiz.prevLabel.toUpperCase()} NEWS
              </Text>
            </View>
            <Text style={styles.heroTitle}>
              {phase === 'results'
                ? 'Quiz Complete — Score & Global Rank'
                : 'Yesterday’s Current Affairs Daily Quiz'}
            </Text>
            <Text style={styles.heroSub}>
              {phase === 'results'
                ? isUnlocked
                  ? 'Your real score is live on Supabase! Review your global rank and explanations, then continue to the 3-pillar Studio.'
                  : 'You completed the quiz! Below is your real score. Sign in with Gmail & pick a username to unlock your Global Rank, or continue straight to the Studio.'
                : `No login needed to take the quiz! ${builtQuiz.questions.length} UPSC MCQs from ${
                    builtQuiz.exactPrevDayCount > 0
                      ? `${builtQuiz.prevLabel} current affairs`
                      : 'the latest current affairs'
                  }. Create a free Gmail account anytime to see your Global Rank.`}
            </Text>
          </View>

          <View style={styles.headerActions}>
            {isUnlocked && cloudProfile ? (
              <Pressable
                onPress={() => setEditingProfile((v) => !v)}
                style={styles.profileChip}
              >
                <Text style={styles.profileName}>@{cloudProfile.username}</Text>
                <Text style={styles.profileEdit}>Edit</Text>
              </Pressable>
            ) : null}

            <EngageButton
              label={phase === 'results' ? 'Open Studio →' : 'Skip to Studio'}
              variant={phase === 'results' ? 'emerald' : 'ghostLight'}
              size="sm"
              onPress={onEnterStudio}
            />
          </View>
        </View>

        {editingProfile && isUnlocked ? (
          <View style={styles.profileEditor}>
            <Text style={styles.editorLabel}>Update Public Leaderboard Profile</Text>
            <View style={styles.editorRow}>
              <TextInput
                value={usernameInput}
                onChangeText={setUsernameInput}
                placeholder="Username (3-20 chars)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.editorInput}
              />
              <TextInput
                value={stateInput}
                onChangeText={setStateInput}
                placeholder="State / City"
                placeholderTextColor="#94A3B8"
                style={styles.editorInput}
              />
              <EngageButton
                label="Save"
                icon="✓"
                variant="emerald"
                loading={savingProfile}
                onPress={() => void handleSaveProfileEdit()}
              />
            </View>
            {profileErr ? <Text style={styles.errBanner}>{profileErr}</Text> : null}
          </View>
        ) : null}

        {/* PHASE 1: GUEST-FRIENDLY QUIZ RUNNER */}
        {phase === 'quiz' && currentQ ? (
          <View
            style={[
              styles.splitLayout,
              isWide && { flexDirection: 'row', alignItems: 'flex-start' },
            ]}
          >
            <View style={[styles.quizColumn, isWide && { flex: 1.4 }]}>
              <View style={styles.quizCard}>
                <View style={styles.quizTopBar}>
                  <View style={styles.navDots}>
                    {builtQuiz.questions.map((q, idx) => {
                      const done = answers[q.id] !== undefined;
                      const active = idx === currentIndex;
                      return (
                        <Pressable
                          key={q.id}
                          onPress={() => setCurrentIndex(idx)}
                          style={[
                            styles.dot,
                            done && styles.dotDone,
                            active && styles.dotActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dotText,
                              (done || active) && { color: '#FFFFFF' },
                            ]}
                          >
                            {idx + 1}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.timerPill}>
                    <Text style={styles.timerText}>⏱ {formatClock(elapsedSec)}</Text>
                  </View>
                </View>

                <View style={styles.qBadgeRow}>
                  <View style={styles.badgeGroup}>
                    <GsBadge paper={currentQ.gsPaper} />
                    <DifficultyBadge level={currentQ.difficulty} />
                    {currentQ.isPyqLinked ? <PyqBadge /> : null}
                  </View>
                  <EngageButton
                    label={isCurrentBookmarked ? 'Saved' : 'Save'}
                    icon={isCurrentBookmarked ? '★' : '☆'}
                    variant={isCurrentBookmarked ? 'amber' : 'outline'}
                    size="sm"
                    onPress={() => onToggleBookmarkQuestion(currentQ)}
                  />
                </View>

                {currentQ.pyqRef ? (
                  <Text style={styles.pyqCaption}>{currentQ.pyqRef}</Text>
                ) : null}

                <Text style={styles.qPrompt}>{currentQ.prompt}</Text>

                {currentQ.statements ? (
                  <View style={styles.statementsBox}>
                    {currentQ.statements.map((st, sIdx) => (
                      <Text key={sIdx} style={styles.stmtText}>
                        {sIdx + 1}. {st}
                      </Text>
                    ))}
                    <Text style={styles.stmtQuestion}>
                      {currentQ.questionType === 'how-many'
                        ? 'How many of the statements given above are correct?'
                        : 'Which of the statements given above is/are correct?'}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.optionsList}>
                  {currentQ.options.map((opt, oIdx) => {
                    const selected = currentSelected === oIdx;
                    return (
                      <Pressable
                        key={oIdx}
                        onPress={() =>
                          setAnswers((prev) => ({ ...prev, [currentQ.id]: oIdx }))
                        }
                        style={({ pressed }) => [
                          styles.optionBtn,
                          selected && styles.optionBtnSelected,
                          { transform: [{ scale: pressed ? 0.985 : 1 }] },
                          Platform.OS === 'web' && ({ cursor: 'pointer', transition: 'all 140ms ease' } as object),
                        ]}
                      >
                        <View
                          style={[
                            styles.letterPill,
                            selected && styles.letterPillSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.letterText,
                              selected && { color: '#FFFFFF' },
                            ]}
                          >
                            {String.fromCharCode(65 + oIdx)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.optionText,
                            selected && { color: '#FFFFFF' },
                          ]}
                        >
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.navRow}>
                  <EngageButton
                    label="Previous"
                    icon="←"
                    variant="outline"
                    disabled={currentIndex === 0}
                    onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  />
                  {currentIndex < builtQuiz.questions.length - 1 ? (
                    <EngageButton
                      label="Next →"
                      variant="indigo"
                      onPress={() => setCurrentIndex((i) => i + 1)}
                    />
                  ) : (
                    <EngageButton
                      label={`Finish Quiz (${answeredCount}/${builtQuiz.questions.length})`}
                      icon="🏁"
                      variant="emerald"
                      onPress={() => void handleSubmitQuiz()}
                    />
                  )}
                </View>

                <Text style={styles.sourceHint}>
                  Source: {currentQ.articleTitle} · {currentQ.sourceDate}
                </Text>
              </View>
            </View>

            <View style={[styles.sideColumn, isWide && { flex: 1 }]}>
              {renderGlobalPanel(false)}
            </View>
          </View>
        ) : null}

        {/* PHASE 2: SCORE, GATED/LIVE GLOBAL RANK & CONTINUE TO STUDIO */}
        {phase === 'results' && activeResult ? (
          <View style={styles.stack}>
            <View style={styles.resultsHero}>
              <View style={styles.kpiRow}>
                <View style={[styles.resKpi, styles.resKpiEmerald]}>
                  <Text style={styles.resKpiLbl}>YOUR SCORE</Text>
                  <Text style={styles.resKpiVal}>
                    {activeResult.score} / {activeResult.total}
                  </Text>
                  <Text style={styles.resKpiSub}>{activeResult.accuracy}% accuracy</Text>
                </View>

                <View style={[styles.resKpi, styles.resKpiIndigo]}>
                  <Text style={styles.resKpiLbl}>GLOBAL RANK</Text>
                  <Text style={styles.resKpiVal}>
                    {isUnlocked
                      ? userEntry
                        ? `#${userEntry.rank}`
                        : '#—'
                      : '🔒 Locked'}
                  </Text>
                  <Text style={styles.resKpiSub}>
                    {isUnlocked
                      ? `of ${entries.length} real aspirants`
                      : 'Sign in with Gmail below'}
                  </Text>
                </View>

                <View style={[styles.resKpi, styles.resKpiAmber]}>
                  <Text style={styles.resKpiLbl}>PERCENTILE</Text>
                  <Text style={styles.resKpiVal}>
                    {isUnlocked && topPercent ? `Top ${topPercent}%` : '🔒'}
                  </Text>
                  <Text style={styles.resKpiSub}>
                    {isUnlocked ? `Global avg: ${averagePct}%` : 'Verified users only'}
                  </Text>
                </View>

                <View style={[styles.resKpi, styles.resKpiSky]}>
                  <Text style={styles.resKpiLbl}>TIME TAKEN</Text>
                  <Text style={styles.resKpiVal}>
                    {formatClock(activeResult.durationSec)}
                  </Text>
                  <Text style={styles.resKpiSub}>
                    News: {activeResult.sourceDateLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.ctaRow}>
                <EngageButton
                  label="Continue to Today’s Current Affairs Studio →"
                  icon="📖"
                  variant="emerald"
                  size="lg"
                  onPress={onEnterStudio}
                  style={{ flex: 1, minWidth: 260 }}
                />
                <EngageButton
                  label={showReview ? 'Hide Explanations' : 'Review Answers'}
                  icon="💡"
                  variant="ghostLight"
                  size="lg"
                  onPress={() => setShowReview((v) => !v)}
                />
                <EngageButton
                  label="Retake Quiz"
                  icon="↻"
                  variant="outline"
                  size="lg"
                  onPress={handleRetake}
                />
              </View>
            </View>

            {renderGlobalPanel(true)}

            {showReview ? (
              <View style={styles.stack}>
                <Text style={styles.reviewHeading}>Option-by-Option Answer Review</Text>
                {activeResult.questions.map((q, idx) => {
                  const picked = activeResult.answers[q.id];
                  const isRight = picked === q.correctIndex;
                  return (
                    <View key={q.id} style={styles.reviewCard}>
                      <View style={styles.qBadgeRow}>
                        <View style={styles.badgeGroup}>
                          <Text style={styles.qIdx}>Q{idx + 1}</Text>
                          <GsBadge paper={q.gsPaper} />
                          <DifficultyBadge level={q.difficulty} />
                        </View>
                        <Text
                          style={[
                            styles.resTag,
                            isRight ? styles.rightTag : styles.wrongTag,
                          ]}
                        >
                          {picked === undefined
                            ? 'Skipped'
                            : isRight
                              ? '✓ Correct'
                              : '✕ Incorrect'}
                        </Text>
                      </View>
                      <Text style={styles.qPrompt}>{q.prompt}</Text>
                      {q.statements?.map((st, sIdx) => (
                        <Text key={sIdx} style={styles.stmtText}>
                          {sIdx + 1}. {st}
                        </Text>
                      ))}
                      <View style={styles.optExpList}>
                        {q.options.map((opt, oIdx) => {
                          const rightOpt = oIdx === q.correctIndex;
                          const pickedOpt = oIdx === picked;
                          return (
                            <View
                              key={oIdx}
                              style={[
                                styles.optExpRow,
                                rightOpt && styles.optExpRight,
                                pickedOpt && !rightOpt && styles.optExpWrong,
                              ]}
                            >
                              <Text style={styles.optExpLetter}>
                                {String.fromCharCode(65 + oIdx)}
                                {rightOpt ? ' ✓' : pickedOpt ? ' ✕' : ''}
                              </Text>
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text style={styles.optExpOpt}>{opt}</Text>
                                <Text style={styles.optExpDesc}>
                                  {q.optionExplanations?.[oIdx] ?? q.explanation}
                                </Text>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1220' },
  scroll: { flex: 1 },
  content: {
    padding: 16,
    paddingTop: Platform.OS === 'android' ? 32 : 18,
    paddingBottom: 40,
    gap: 16,
    maxWidth: 1160,
    width: '100%',
    alignSelf: 'center',
  },
  topHeader: {
    backgroundColor: '#111D35',
    borderRadius: 22,
    padding: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.25)',
    ...createButtonShadow('rgba(79, 70, 229, 0.3)', 'glow'),
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: '#34D399' },
  topEyebrow: { color: '#6EE7B7', fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  heroTitle: { color: '#FFFFFF', fontSize: 23, fontWeight: '800', lineHeight: 30 },
  heroSub: { color: '#CBD5E1', fontSize: 13, lineHeight: 19, maxWidth: 680 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  profileName: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  profileEdit: { color: '#93C5FD', fontSize: 11, fontWeight: '700' },
  profileEditor: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  editorLabel: { fontSize: 12, fontWeight: '800', color: COLORS.ink },
  editorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  editorInput: {
    flex: 1,
    minWidth: 150,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.ink,
  },
  splitLayout: { gap: 16 },
  quizColumn: { gap: 12 },
  sideColumn: { gap: 12 },
  quizCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quizTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  navDots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: COLORS.accent },
  dotActive: {
    backgroundColor: PILLAR_THEMES.practice.color,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  dotText: { fontSize: 12, fontWeight: '800', color: COLORS.inkSoft },
  timerPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  timerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  qBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  pyqCaption: { fontSize: 11.5, fontWeight: '700', color: COLORS.indigoText },
  qPrompt: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink, lineHeight: 24 },
  statementsBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  stmtText: { fontSize: 13.5, color: '#1E293B', lineHeight: 20 },
  stmtQuestion: { fontSize: 13, fontWeight: '800', color: COLORS.ink, marginTop: 4 },
  optionsList: { gap: 9 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 13,
    borderWidth: 1.2,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  optionBtnSelected: {
    backgroundColor: COLORS.indigo,
    borderColor: '#4338CA',
    ...createButtonShadow('rgba(79, 70, 229, 0.35)', 'md'),
  },
  letterPill: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterPillSelected: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderColor: 'rgba(255,255,255,0.35)',
  },
  letterText: { fontSize: 12.5, fontWeight: '800', color: COLORS.inkSoft },
  optionText: { flex: 1, fontSize: 13.5, color: COLORS.ink, lineHeight: 20, fontWeight: '600' },
  navRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
  },
  sourceHint: { fontSize: 11.5, color: COLORS.muted, fontStyle: 'italic' },
  boardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  boardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  boardEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: COLORS.indigo },
  boardTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  liveBadge: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveBadgeText: { color: COLORS.accentText, fontSize: 10.5, fontWeight: '800' },
  boardStatsRow: { flexDirection: 'row', gap: 8 },
  boardMiniStat: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  boardMiniNum: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  boardMiniLbl: { fontSize: 10.5, fontWeight: '600', color: COLORS.muted },
  boardFilterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  errBanner: {
    backgroundColor: COLORS.redSoft,
    color: COLORS.redText,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    fontSize: 11.5,
    fontWeight: '600',
    padding: 9,
    borderRadius: 9,
  },
  hintBanner: {
    backgroundColor: COLORS.amberSoft,
    color: COLORS.amberText,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    fontSize: 11.5,
    fontWeight: '600',
    padding: 9,
    borderRadius: 9,
  },
  shareBanner: {
    backgroundColor: COLORS.accentSoft,
    color: COLORS.accentText,
    fontSize: 11.5,
    fontWeight: '700',
    padding: 8,
    borderRadius: 9,
  },
  emptyBoard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    alignItems: 'center',
    gap: 4,
  },
  emptyBoardTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink },
  emptyBoardSub: { fontSize: 12, color: COLORS.muted, textAlign: 'center', lineHeight: 17 },
  boardList: { gap: 7 },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  leaderRowMe: {
    backgroundColor: COLORS.indigoSoft,
    borderColor: COLORS.indigo,
    borderWidth: 1.5,
  },
  rankCol: { width: 34, alignItems: 'center' },
  rankText: { fontSize: 13, fontWeight: '800', color: COLORS.inkSoft },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leaderName: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink, flexShrink: 1 },
  youBadge: { backgroundColor: COLORS.indigo, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
  youBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  leaderMeta: { fontSize: 11, color: COLORS.muted, fontWeight: '500', marginTop: 1 },
  scoreCol: { alignItems: 'flex-end' },
  leaderScore: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink },
  leaderPct: { fontSize: 11, fontWeight: '700', color: COLORS.accentText },
  boardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    gap: 6,
  },
  boardFootnote: { fontSize: 11, color: COLORS.muted, lineHeight: 16 },
  accountLinks: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkText: { fontSize: 12, fontWeight: '700', color: COLORS.indigoText },
  stack: { gap: 14 },
  resultsHero: {
    backgroundColor: '#13203A',
    borderRadius: 22,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  resKpi: { flex: 1, minWidth: 135, borderRadius: 16, padding: 14, gap: 3, borderWidth: 1 },
  resKpiEmerald: { backgroundColor: 'rgba(16, 185, 129, 0.16)', borderColor: 'rgba(52, 211, 153, 0.4)' },
  resKpiIndigo: { backgroundColor: 'rgba(99, 102, 241, 0.2)', borderColor: 'rgba(165, 180, 252, 0.4)' },
  resKpiAmber: { backgroundColor: 'rgba(245, 158, 11, 0.18)', borderColor: 'rgba(252, 211, 77, 0.4)' },
  resKpiSky: { backgroundColor: 'rgba(14, 165, 233, 0.18)', borderColor: 'rgba(125, 211, 252, 0.4)' },
  resKpiLbl: { color: '#CBD5E1', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  resKpiVal: { color: '#FFFFFF', fontSize: 25, fontWeight: '800' },
  resKpiSub: { color: '#E2E8F0', fontSize: 11.5, fontWeight: '600' },
  ctaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  reviewHeading: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  reviewCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10 },
  qIdx: { fontSize: 12.5, fontWeight: '800', color: COLORS.muted },
  resTag: {
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  rightTag: { backgroundColor: COLORS.accentSoft, color: COLORS.accentText },
  wrongTag: { backgroundColor: COLORS.redSoft, color: COLORS.redText },
  optExpList: { gap: 7 },
  optExpRow: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  optExpRight: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accentBorder },
  optExpWrong: { backgroundColor: COLORS.redSoft, borderColor: COLORS.redBorder },
  optExpLetter: { width: 30, fontSize: 12, fontWeight: '800', color: COLORS.muted },
  optExpOpt: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  optExpDesc: { fontSize: 12, color: COLORS.inkSoft, lineHeight: 17 },
});
