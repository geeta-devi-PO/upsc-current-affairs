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
import type {
  AspirantProfile,
  DailyQuizResult,
  HtArticle,
  LeaderboardEntry,
  QuizQuestion,
} from '../types';
import {
  buildPreviousDayDailyQuiz,
  computeRealLeaderboard,
  fetchRemoteLeaderboard,
  submitRemoteLeaderboardScore,
  type GlobalLeaderboardSnapshot,
  type LeaderboardScope,
  type LeaderboardStorageKind,
} from '../services/dailyQuiz';
import { COLORS, createButtonShadow, PILLAR_THEMES } from '../theme';
import { DifficultyBadge, GsBadge, PyqBadge } from './PillBadges';
import { EngageButton, FilterChip } from './InteractiveButton';

interface DailyQuizLandingProps {
  articles: HtArticle[];
  profile: AspirantProfile;
  existingResult: DailyQuizResult | null;
  streakDays: number;
  proxyUrl: string;
  bookmarkedQuestionIds: Set<string>;
  onUpdateProfile: (next: AspirantProfile) => Promise<void>;
  onToggleBookmarkQuestion: (q: QuizQuestion) => void;
  onCompleteDailyQuiz: (result: DailyQuizResult) => Promise<void>;
  onLeaderboardSnapshot?: (snapshot: GlobalLeaderboardSnapshot) => void;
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
  profile,
  existingResult,
  streakDays,
  proxyUrl,
  bookmarkedQuestionIds,
  onUpdateProfile,
  onToggleBookmarkQuestion,
  onCompleteDailyQuiz,
  onLeaderboardSnapshot,
  onEnterStudio,
}: DailyQuizLandingProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const builtQuiz = useMemo(
    () => buildPreviousDayDailyQuiz(articles, 5),
    [articles]
  );

  // If user already completed today's quiz, start on Results/Leaderboard view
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
  const [boardFilter, setBoardFilter] = useState<'top10' | 'all'>('top10');
  const [boardScope, setBoardScope] = useState<LeaderboardScope>('today');
  const [refreshingBoard, setRefreshingBoard] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  // Editable aspirant profile
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [stateInput, setStateInput] = useState(profile.state);

  // Real remote leaderboard state
  const [serverEntries, setServerEntries] = useState<Omit<LeaderboardEntry, 'rank'>[]>([]);
  const [storageKind, setStorageKind] = useState<LeaderboardStorageKind>('offline');
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(profile.name);
    setStateInput(profile.state);
  }, [profile]);

  useEffect(() => {
    if (existingResult && !activeResult) {
      setActiveResult(existingResult);
      setPhase('results');
    }
  }, [existingResult, activeResult]);

  async function refreshLeaderboard(scopeOverride?: LeaderboardScope) {
    const scopeToFetch = scopeOverride ?? boardScope;
    setRefreshingBoard(true);
    const resp = await fetchRemoteLeaderboard(
      builtQuiz.todayKey,
      scopeToFetch,
      proxyUrl || undefined
    );
    setRefreshingBoard(false);
    if (resp.ok) {
      setServerEntries(resp.entries);
      setStorageKind(resp.storage);
      setSyncedAt(resp.syncedAt);
    } else {
      setStorageKind('offline');
    }
  }

  useEffect(() => {
    void refreshLeaderboard(boardScope);
    const intervalId = setInterval(() => {
      void refreshLeaderboard(boardScope);
    }, 15000);
    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [builtQuiz.todayKey, boardScope, proxyUrl]);

  useEffect(() => {
    if (phase !== 'quiz') return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const leaderboard = useMemo(
    () =>
      computeRealLeaderboard({
        dateKey: builtQuiz.todayKey,
        scope: boardScope,
        profile,
        userResult: activeResult,
        userStreak: streakDays + (activeResult ? 1 : 0),
        serverEntries,
        storage: storageKind,
        syncedAt,
      }),
    [
      builtQuiz.todayKey,
      boardScope,
      profile,
      activeResult,
      streakDays,
      serverEntries,
      storageKind,
      syncedAt,
    ]
  );

  useEffect(() => {
    if (onLeaderboardSnapshot) {
      onLeaderboardSnapshot(leaderboard);
    }
  }, [leaderboard, onLeaderboardSnapshot]);

  const visibleBoardEntries = useMemo(() => {
    if (boardFilter === 'all') return leaderboard.entries;
    const top10 = leaderboard.entries.slice(0, 10);
    if (
      leaderboard.userEntry &&
      !top10.some((e) => e.playerId === leaderboard.userEntry?.playerId)
    ) {
      return [...top10, leaderboard.userEntry];
    }
    return top10;
  }, [boardFilter, leaderboard]);

  async function handleSaveProfile() {
    const cleanName = nameInput.trim() || 'UPSC Aspirant';
    const cleanState = stateInput.trim() || 'India';
    const updated: AspirantProfile = {
      ...profile,
      name: cleanName,
      state: cleanState,
    };
    await onUpdateProfile(updated);
    setEditingProfile(false);
    if (activeResult) {
      const resp = await submitRemoteLeaderboardScore({
        dateKey: builtQuiz.todayKey,
        profile: updated,
        result: activeResult,
        streak: Math.max(1, streakDays),
        proxyBaseUrl: proxyUrl || undefined,
      });
      if (resp.ok) {
        setServerEntries(resp.entries);
        setStorageKind(resp.storage);
        setSyncedAt(resp.syncedAt);
      }
    }
  }

  async function handleShareQuiz() {
    const rankStr = leaderboard.userEntry
      ? `Rank #${leaderboard.userEntry.rank}/${leaderboard.totalAspirants} (${leaderboard.userEntry.accuracy}%)`
      : 'Take today’s challenge';
    const url =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.href
        : 'https://www.hindustantimes.com/';
    const message = `I just took the UPSC Daily Current Affairs Quiz (${builtQuiz.prevLabel}) — ${rankStr}! Compete live on the Global Leaderboard: ${url}`;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      setShareNotice('Challenge link copied — share with fellow aspirants to compete live!');
      setTimeout(() => setShareNotice(null), 3000);
      return;
    }
    await Share.share({ message, title: 'UPSC Daily Quiz Global Challenge' });
  }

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

    const resp = await submitRemoteLeaderboardScore({
      dateKey: builtQuiz.todayKey,
      profile,
      result,
      streak: Math.max(1, streakDays + 1),
      proxyBaseUrl: proxyUrl || undefined,
    });
    if (resp.ok) {
      setServerEntries(resp.entries);
      setStorageKind(resp.storage);
      setSyncedAt(resp.syncedAt);
      setBoardScope('today');
    }
  }

  function handleRetake() {
    setAnswers({});
    setCurrentIndex(0);
    setElapsedSec(0);
    setShowReview(false);
    setPhase('quiz');
  }

  function renderLeaderboardCard(expandedMode: boolean) {
    const rows = expandedMode ? visibleBoardEntries : leaderboard.entries.slice(0, 6);
    const isPersistentLive =
      storageKind === 'upstash-redis' || storageKind === 'local-disk';
    const statusLabel =
      storageKind === 'upstash-redis'
        ? '● Live Cloud DB'
        : storageKind === 'local-disk'
          ? '● Live Local DB'
          : storageKind === 'memory-ephemeral'
            ? '● Live (In-Memory)'
            : 'Offline';
    const statusPalette = isPersistentLive
      ? { bg: COLORS.accentSoft, border: COLORS.accentBorder, text: COLORS.accentText }
      : storageKind === 'memory-ephemeral'
        ? { bg: COLORS.amberSoft, border: COLORS.amberBorder, text: COLORS.amberText }
        : { bg: COLORS.redSoft, border: COLORS.redBorder, text: COLORS.redText };

    return (
      <View style={styles.boardCard}>
        <View style={styles.boardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.boardEyebrow}>REAL GLOBAL DASHBOARD</Text>
            <Text style={styles.boardTitle}>
              {boardScope === 'today' ? 'Today’s Live Ranking' : 'All-Time Live Ranking'}
            </Text>
          </View>
          <View
            style={[
              styles.cohortPill,
              {
                backgroundColor: statusPalette.bg,
                borderColor: statusPalette.border,
              },
            ]}
          >
            <Text style={[styles.cohortPillText, { color: statusPalette.text }]}>
              {statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.boardStatsRow}>
          <View style={styles.boardMiniStat}>
            <Text style={styles.boardMiniNum}>
              {leaderboard.userEntry ? `#${leaderboard.userEntry.rank}` : '—'}
            </Text>
            <Text style={styles.boardMiniLbl}>Your Rank</Text>
          </View>
          <View style={styles.boardMiniStat}>
            <Text style={styles.boardMiniNum}>{leaderboard.totalAspirants}</Text>
            <Text style={styles.boardMiniLbl}>Real Users</Text>
          </View>
          <View style={styles.boardMiniStat}>
            <Text style={styles.boardMiniNum}>
              {leaderboard.totalAspirants > 0 ? `${leaderboard.averagePct}%` : '—'}
            </Text>
            <Text style={styles.boardMiniLbl}>Live Avg</Text>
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
            label={refreshingBoard ? 'Syncing' : 'Refresh'}
            icon="↻"
            variant="softIndigo"
            size="sm"
            loading={refreshingBoard}
            onPress={() => void refreshLeaderboard()}
          />
          <EngageButton
            label="Invite"
            icon="📤"
            variant="softEmerald"
            size="sm"
            onPress={() => void handleShareQuiz()}
          />
        </View>

        {expandedMode && leaderboard.totalAspirants > 10 ? (
          <View style={styles.boardFilterRow}>
            <FilterChip
              label="Top 10"
              active={boardFilter === 'top10'}
              accentColor={COLORS.indigo}
              compact
              onPress={() => setBoardFilter('top10')}
            />
            <FilterChip
              label={`All (${leaderboard.totalAspirants})`}
              active={boardFilter === 'all'}
              accentColor={COLORS.indigo}
              compact
              onPress={() => setBoardFilter('all')}
            />
          </View>
        ) : null}

        {shareNotice ? (
          <Text style={styles.shareBanner}>{shareNotice}</Text>
        ) : null}

        {rows.length === 0 ? (
          <View style={styles.emptyBoard}>
            <Text style={styles.emptyBoardTitle}>No real submissions yet today</Text>
            <Text style={styles.emptyBoardSub}>
              Complete the 5-question Daily Quiz to claim Rank #1 on the live global board!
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
                        {entry.name}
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

        <Text style={styles.boardFootnote}>
          {storageKind === 'upstash-redis'
            ? `Real user data persisted in cloud Redis · Auto-refreshes every 15s${
                syncedAt ? ` · Synced ${new Date(syncedAt).toLocaleTimeString('en-IN')}` : ''
              }`
            : storageKind === 'local-disk'
              ? `Real user data persisted in server/data/leaderboard.json · Auto-refreshes every 15s${
                  syncedAt ? ` · Synced ${new Date(syncedAt).toLocaleTimeString('en-IN')}` : ''
                }`
              : storageKind === 'memory-ephemeral'
                ? 'Live real submissions only (no fake peers). Set UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN in Vercel for permanent cross-instance storage.'
                : 'Offline — showing your local saved score only. Start "npm run api" locally or deploy to Vercel to sync live rankings.'}
        </Text>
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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
      >
        {/* Top Brand + Profile Bar */}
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
                ? 'Daily Quiz Complete — Check Your Global Rank'
                : 'Yesterday’s Current Affairs Daily Challenge'}
            </Text>
            <Text style={styles.heroSub}>
              {phase === 'results'
                ? 'Review your score, global standing, and option-by-option explanations — then jump straight into today’s 3-pillar studio.'
                : `${builtQuiz.questions.length} crisp UPSC MCQs from ${
                    builtQuiz.exactPrevDayCount > 0
                      ? `${builtQuiz.prevLabel} (${builtQuiz.exactPrevDayCount} previous-day + latest highlights)`
                      : 'the most recent current affairs highlights'
                  }. Complete it to unlock your Global Rank & open the Studio.`}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setEditingProfile((v) => !v)}
              style={({ pressed }) => [
                styles.profileChip,
                { transform: [{ scale: pressed ? 0.96 : 1 }] },
              ]}
            >
              <Text style={styles.profileName} numberOfLines={1}>
                👤 {profile.name}
              </Text>
              <Text style={styles.profileEdit}>Edit</Text>
            </Pressable>

            <EngageButton
              label={phase === 'results' ? 'Open Studio →' : 'Skip to Studio'}
              variant={phase === 'results' ? 'emerald' : 'ghostLight'}
              size="sm"
              onPress={onEnterStudio}
            />
          </View>
        </View>

        {editingProfile ? (
          <View style={styles.profileEditor}>
            <Text style={styles.editorLabel}>Leaderboard Profile</Text>
            <View style={styles.editorRow}>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Your display name"
                placeholderTextColor="#94A3B8"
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
                size="md"
                onPress={() => void handleSaveProfile()}
              />
            </View>
          </View>
        ) : null}

        {/* --- PHASE 1: DAILY QUIZ RUNNER --- */}
        {phase === 'quiz' && currentQ ? (
          <View style={[styles.splitLayout, isWide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <View style={[styles.quizColumn, isWide && { flex: 1.45 }]}>
              <View style={styles.quizCard}>
                {/* Progress + Timer */}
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
                      label={`Submit & See Rank (${answeredCount}/${builtQuiz.questions.length})`}
                      icon="🏆"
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
              {renderLeaderboardCard(false)}
            </View>
          </View>
        ) : null}

        {/* --- PHASE 2: SCORE, GLOBAL RANK & CONTINUE TO STUDIO --- */}
        {phase === 'results' && activeResult ? (
          <View style={styles.stack}>
            {/* Score + Global Rank Showcase */}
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
                    {leaderboard.userEntry ? `#${leaderboard.userEntry.rank}` : '#—'}
                  </Text>
                  <Text style={styles.resKpiSub}>
                    of {leaderboard.totalAspirants} aspirants
                  </Text>
                </View>

                <View style={[styles.resKpi, styles.resKpiAmber]}>
                  <Text style={styles.resKpiLbl}>PERCENTILE</Text>
                  <Text style={styles.resKpiVal}>
                    Top{' '}
                    {leaderboard.userEntry
                      ? Math.max(
                          1,
                          Math.ceil(
                            (leaderboard.userEntry.rank /
                              Math.max(1, leaderboard.totalAspirants)) *
                              100
                          )
                        )
                      : 100}
                    %
                  </Text>
                  <Text style={styles.resKpiSub}>
                    Global avg: {leaderboard.averagePct}%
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

              {/* Comparison bar */}
              <View style={styles.compareBox}>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLbl}>You ({activeResult.accuracy}%)</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${activeResult.accuracy}%`,
                          backgroundColor: COLORS.accent,
                        },
                      ]}
                    />
                  </View>
                </View>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLbl}>
                    Global Avg ({leaderboard.averagePct}%)
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${leaderboard.averagePct}%`,
                          backgroundColor: COLORS.indigo,
                        },
                      ]}
                    />
                  </View>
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

            {renderLeaderboardCard(true)}

            {showReview ? (
              <View style={styles.stack}>
                <Text style={styles.reviewHeading}>
                  Option-by-Option Answer Review
                </Text>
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
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#34D399',
  },
  topEyebrow: {
    color: '#6EE7B7',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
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
  profileName: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', maxWidth: 130 },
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
  boardEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.indigo,
  },
  boardTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  cohortPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  cohortPillText: { fontSize: 10.5, fontWeight: '800' },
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
  youBadge: {
    backgroundColor: COLORS.indigo,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  youBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  leaderMeta: { fontSize: 11, color: COLORS.muted, fontWeight: '500', marginTop: 1 },
  scoreCol: { alignItems: 'flex-end' },
  leaderScore: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink },
  leaderPct: { fontSize: 11, fontWeight: '700', color: COLORS.accentText },
  boardFootnote: { fontSize: 11, color: COLORS.muted, lineHeight: 16 },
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
  resKpi: {
    flex: 1,
    minWidth: 135,
    borderRadius: 16,
    padding: 14,
    gap: 3,
    borderWidth: 1,
  },
  resKpiEmerald: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.4)',
  },
  resKpiIndigo: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderColor: 'rgba(165, 180, 252, 0.4)',
  },
  resKpiAmber: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderColor: 'rgba(252, 211, 77, 0.4)',
  },
  resKpiSky: {
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
    borderColor: 'rgba(125, 211, 252, 0.4)',
  },
  resKpiLbl: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  resKpiVal: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  resKpiSub: { color: '#E2E8F0', fontSize: 11.5, fontWeight: '600' },
  compareBox: { gap: 8 },
  compareRow: { gap: 4 },
  compareLbl: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  barTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 999 },
  ctaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  reviewHeading: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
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
  optExpRight: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  optExpWrong: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
  },
  optExpLetter: { width: 30, fontSize: 12, fontWeight: '800', color: COLORS.muted },
  optExpOpt: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  optExpDesc: { fontSize: 12, color: COLORS.inkSoft, lineHeight: 17 },
});
