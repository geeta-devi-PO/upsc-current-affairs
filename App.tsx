import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type {
  AppPillar,
  AspirantProfile,
  BookmarkedQuestion,
  DailyQuizResult,
  GsPaper,
  HtArticle,
  MainsAttempt,
  MainsLaunchRequest,
  QuestionAttemptRecord,
  QuizAttempt,
  QuizLaunchRequest,
  QuizQuestion,
  RevisionReminder,
  RevisionTestPreset,
  StudySettings,
} from './src/types';
import { enhanceArticleWithAi, fetchAllHtFeeds } from './src/services/htNews';
import { getSeedArticles } from './src/data/fallbackArticles';
import { generateRevisionTest, generateTopicQuiz } from './src/services/quizGenerator';
import { computePerformanceAnalytics, nextSpacedInterval } from './src/services/analytics';
import {
  computeRealLeaderboard,
  fetchRemoteLeaderboard,
  getDailyQuizDateMeta,
  type GlobalLeaderboardSnapshot,
} from './src/services/dailyQuiz';
import { DEFAULT_SYLLABUS_BY_PAPER } from './src/data/syllabusKnowledge';
import {
  createDefaultProfile,
  DEFAULT_STUDY_SETTINGS,
  loadAspirantProfile,
  loadBookmarkedQuestions,
  loadBookmarks,
  loadCachedArticles,
  loadDailyQuizResults,
  loadMainsAttempts,
  loadMainsDrafts,
  loadProxyUrl,
  loadQuestionRecords,
  loadQuizAttempts,
  loadReminders,
  loadStudySettings,
  saveAspirantProfile,
  saveBookmarkedQuestions,
  saveBookmarks,
  saveCachedArticles,
  saveDailyQuizResult,
  saveMainsAttempts,
  saveMainsDrafts,
  saveProxyUrl,
  saveQuestionRecords,
  saveQuizAttempt,
  saveReminders,
  saveStudySettings,
} from './src/services/storage';
import UnderstandScreen from './src/screens/UnderstandScreen';
import PracticeScreen from './src/screens/PracticeScreen';
import ImproveScreen from './src/screens/ImproveScreen';
import ArticleModal from './src/components/ArticleModal';
import SettingsModal from './src/components/SettingsModal';
import DailyQuizLanding from './src/components/DailyQuizLanding';
import { COLORS, createButtonShadow, PILLAR_THEMES } from './src/theme';

const PILLARS: { id: AppPillar; title: string; subtitle: string; step: string }[] = [
  { id: 'understand', title: 'Understand', subtitle: 'Affairs & Syllabus', step: 'PILLAR 1' },
  { id: 'practice', title: 'Practice', subtitle: 'MCQs, PYQ & Mains', step: 'PILLAR 2' },
  { id: 'improve', title: 'Improve', subtitle: 'Analytics & Revision', step: 'PILLAR 3' },
];

export default function App() {
  const [pillar, setPillar] = useState<AppPillar>('understand');
  const [articles, setArticles] = useState<HtArticle[]>(() => getSeedArticles());
  const [bookmarks, setBookmarks] = useState<HtArticle[]>([]);
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<BookmarkedQuestion[]>([]);
  const [questionRecords, setQuestionRecords] = useState<QuestionAttemptRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [mainsAttempts, setMainsAttempts] = useState<MainsAttempt[]>([]);
  const [mainsDrafts, setMainsDrafts] = useState<Record<string, string>>({});
  const [reminders, setReminders] = useState<RevisionReminder[]>([]);
  const [settings, setSettings] = useState<StudySettings>(DEFAULT_STUDY_SETTINGS);
  const [proxyUrl, setProxyUrl] = useState('');
  const [profile, setProfile] = useState<AspirantProfile>(() => createDefaultProfile());
  const [dailyResults, setDailyResults] = useState<Record<string, DailyQuizResult>>({});
  const [showDailyLanding, setShowDailyLanding] = useState(true);
  const [liveRankSnapshot, setLiveRankSnapshot] = useState<GlobalLeaderboardSnapshot | null>(
    null
  );

  const [loading, setLoading] = useState(false);
  const [isDemoData, setIsDemoData] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<HtArticle | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [quizLaunchRequest, setQuizLaunchRequest] = useState<QuizLaunchRequest | null>(null);
  const [mainsLaunchRequest, setMainsLaunchRequest] = useState<MainsLaunchRequest | null>(null);

  const bookmarkIds = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks]
  );

  const bookmarkedQuestionIds = useMemo(
    () => new Set(bookmarkedQuestions.map((b) => b.question.id)),
    [bookmarkedQuestions]
  );

  const analytics = useMemo(
    () =>
      computePerformanceAnalytics({
        questionRecords,
        quizAttempts,
        mainsAttempts,
        reminders,
      }),
    [questionRecords, quizAttempts, mainsAttempts, reminders]
  );

  const todayKey = useMemo(() => getDailyQuizDateMeta().todayKey, []);
  const todayDailyResult = dailyResults[todayKey] ?? null;

  const globalRankSummary = useMemo(
    () =>
      liveRankSnapshot ??
      computeRealLeaderboard({
        dateKey: todayKey,
        scope: 'today',
        profile,
        userResult: todayDailyResult,
        userStreak: analytics.streakDays,
        serverEntries: [],
        storage: 'offline',
        syncedAt: null,
      }),
    [liveRankSnapshot, todayKey, todayDailyResult, profile, analytics.streakDays]
  );

  // Keep real rank badge fresh even while browsing the main Studio
  useEffect(() => {
    if (showDailyLanding) return;
    let active = true;
    const syncHeaderRank = async () => {
      const resp = await fetchRemoteLeaderboard(todayKey, 'today', proxyUrl || undefined);
      if (!active || !resp.ok) return;
      setLiveRankSnapshot(
        computeRealLeaderboard({
          dateKey: todayKey,
          scope: 'today',
          profile,
          userResult: todayDailyResult,
          userStreak: analytics.streakDays,
          serverEntries: resp.entries,
          storage: resp.storage,
          syncedAt: resp.syncedAt,
        })
      );
    };
    void syncHeaderRank();
    const id = setInterval(() => void syncHeaderRank(), 20000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [showDailyLanding, todayKey, proxyUrl, profile, todayDailyResult, analytics.streakDays]);

  const syncLiveFeeds = useCallback(
    async (overrideProxy?: string) => {
      setLoading(true);
      setStatusMessage(null);
      try {
        const { articles: fetched, failedFeeds } = await fetchAllHtFeeds(
          undefined,
          overrideProxy ?? (proxyUrl || undefined)
        );
        if (fetched.length > 0) {
          setArticles(fetched);
          setIsDemoData(false);
          await saveCachedArticles(fetched);
          const upscCount = fetched.filter((a) => a.isUpscRelevant).length;
          setStatusMessage(
            `Synced ${fetched.length} Hindustan Times stories (${upscCount} UPSC-relevant)${failedFeeds.length ? ` · Skipped: ${failedFeeds.join(', ')}` : ''
            }`
          );
        } else {
          setStatusMessage(
            'No stories returned from Hindustan Times RSS. Using cached articles.'
          );
        }
      } catch {
        setStatusMessage(
          Platform.OS === 'web'
            ? 'Could not reach /api/news proxy. Start it with "npm run api" to load live Hindustan Times RSS on Web.'
            : 'Network error fetching Hindustan Times RSS. Showing cached articles.'
        );
      } finally {
        setLoading(false);
      }
    },
    [proxyUrl]
  );

  useEffect(() => {
    (async () => {
      const [
        cached,
        savedBm,
        savedBmQs,
        savedRecords,
        savedAttempts,
        savedMains,
        savedDrafts,
        savedReminders,
        savedSettings,
        savedProxy,
        savedProfile,
        savedDailyResults,
      ] = await Promise.all([
        loadCachedArticles(),
        loadBookmarks(),
        loadBookmarkedQuestions(),
        loadQuestionRecords(),
        loadQuizAttempts(),
        loadMainsAttempts(),
        loadMainsDrafts(),
        loadReminders(),
        loadStudySettings(),
        loadProxyUrl(),
        loadAspirantProfile(),
        loadDailyQuizResults(),
      ]);
      if (cached.length > 0) {
        setArticles(cached);
        setIsDemoData(false);
      }
      setBookmarks(savedBm);
      setBookmarkedQuestions(savedBmQs);
      setQuestionRecords(savedRecords);
      setQuizAttempts(savedAttempts);
      setMainsAttempts(savedMains);
      setMainsDrafts(savedDrafts);
      setReminders(savedReminders);
      setSettings(savedSettings);
      setProxyUrl(savedProxy);
      setProfile(savedProfile);
      setDailyResults(savedDailyResults);
      void syncLiveFeeds(savedProxy || undefined);
    })();
    // Initial mount hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function upsertReminder(nextItem: RevisionReminder) {
    setReminders((prev) => {
      const existingIdx = prev.findIndex(
        (r) =>
          !r.completed &&
          r.targetType === nextItem.targetType &&
          r.targetId === nextItem.targetId
      );
      const next =
        existingIdx >= 0
          ? prev.map((r, idx) => (idx === existingIdx ? { ...r, ...nextItem, id: r.id } : r))
          : [nextItem, ...prev];
      void saveReminders(next);
      return next;
    });
  }

  function toggleBookmarkArticle(article: HtArticle) {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === article.id);
      const next = exists ? prev.filter((b) => b.id !== article.id) : [article, ...prev];
      void saveBookmarks(next);
      if (!exists) {
        upsertReminder({
          id: `rem-art-${article.id}`,
          targetType: 'article',
          targetId: article.id,
          title: article.title,
          topicKey: article.syllabusMapping.topicKey,
          gsPaper: article.gsPaper,
          reason: `Bookmarked article (${article.syllabusMapping.syllabusCode})`,
          intervalDays: 1,
          repetitions: 0,
          dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        });
      }
      return next;
    });
  }

  function toggleBookmarkQuestion(question: QuizQuestion) {
    setBookmarkedQuestions((prev) => {
      const exists = prev.some((b) => b.question.id === question.id);
      const next = exists
        ? prev.filter((b) => b.question.id !== question.id)
        : [{ question, savedAt: new Date().toISOString(), note: '' }, ...prev];
      void saveBookmarkedQuestions(next);
      if (!exists) {
        upsertReminder({
          id: `rem-q-${question.id}`,
          targetType: 'question',
          targetId: question.id,
          title: question.prompt.slice(0, 110),
          topicKey: question.topicKey,
          gsPaper: question.gsPaper,
          reason: `Bookmarked ${question.difficulty} MCQ (${question.topicLabel})`,
          intervalDays: 1,
          repetitions: 0,
          dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        });
      }
      return next;
    });
  }

  function handleUpdateQuestionNote(questionId: string, note: string) {
    setBookmarkedQuestions((prev) => {
      const next = prev.map((b) =>
        b.question.id === questionId ? { ...b, note } : b
      );
      void saveBookmarkedQuestions(next);
      return next;
    });
  }

  function handleScheduleArticleReminder(article: HtArticle, days: number) {
    upsertReminder({
      id: `rem-art-${article.id}`,
      targetType: 'article',
      targetId: article.id,
      title: article.title,
      topicKey: article.syllabusMapping.topicKey,
      gsPaper: article.gsPaper,
      reason: `Scheduled from Understand (${article.syllabusMapping.syllabusCode})`,
      intervalDays: days,
      repetitions: 0,
      dueAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
    });
  }

  function handleAddManualReminder(title: string, gsPaper: GsPaper, days: number) {
    upsertReminder({
      id: `rem-manual-${Date.now()}`,
      targetType: 'topic',
      targetId: `manual-${Date.now()}`,
      title,
      topicKey: DEFAULT_SYLLABUS_BY_PAPER[gsPaper].topicKey,
      gsPaper,
      reason: 'Custom revision reminder',
      intervalDays: days,
      repetitions: 0,
      dueAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
    });
  }

  function handleMarkReminderReviewed(reminderId: string) {
    setReminders((prev) => {
      const next = prev.map((r) => {
        if (r.id !== reminderId) return r;
        const adv = nextSpacedInterval(r.repetitions);
        return {
          ...r,
          intervalDays: adv.intervalDays,
          repetitions: adv.repetitions,
          dueAt: adv.dueAt,
          lastReviewedAt: new Date().toISOString(),
          completed: adv.completed,
        };
      });
      void saveReminders(next);
      return next;
    });
  }

  function handleSnoozeReminder(reminderId: string, days: number) {
    setReminders((prev) => {
      const next = prev.map((r) =>
        r.id === reminderId
          ? {
            ...r,
            dueAt: new Date(
              Math.max(Date.now(), Date.parse(r.dueAt)) + days * 86400000
            ).toISOString(),
          }
          : r
      );
      void saveReminders(next);
      return next;
    });
  }

  function handleDeleteReminder(reminderId: string) {
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== reminderId);
      void saveReminders(next);
      return next;
    });
  }

  async function handleEnhanceAi(article: HtArticle): Promise<string | null> {
    try {
      const patch = await enhanceArticleWithAi(article, proxyUrl || undefined);
      if (!patch) {
        return 'GEMINI_API_KEY is not configured on the backend — showing built-in UPSC brief, syllabus map & static links.';
      }
      const updated: HtArticle = { ...article, ...patch };
      setArticles((prev) => {
        const next = prev.map((a) => (a.id === updated.id ? updated : a));
        void saveCachedArticles(next);
        return next;
      });
      setSelectedArticle(updated);
      return null;
    } catch {
      return 'Could not reach /api/digest backend. Make sure "npm run api" is running.';
    }
  }

  async function handleSaveProxy(url: string) {
    const clean = url.trim();
    setProxyUrl(clean);
    await saveProxyUrl(clean);
  }

  async function handleSaveSettings(next: StudySettings) {
    setSettings(next);
    await saveStudySettings(next);
  }

  async function handleUpdateProfile(next: AspirantProfile) {
    setProfile(next);
    await saveAspirantProfile(next);
  }

  async function handleCompleteDailyQuiz(result: DailyQuizResult) {
    const nextMap = await saveDailyQuizResult(result);
    setDailyResults(nextMap);

    const records: QuestionAttemptRecord[] = [];
    for (const q of result.questions) {
      const picked = result.answers[q.id];
      if (picked === undefined) continue;
      records.push({
        id: `rec-daily-${Date.now()}-${q.id}`,
        questionId: q.id,
        question: q,
        topicKey: q.topicKey,
        topicLabel: q.topicLabel,
        gsPaper: q.gsPaper,
        difficulty: q.difficulty,
        selectedIndex: picked,
        correctIndex: q.correctIndex,
        isCorrect: picked === q.correctIndex,
        attemptedAt: result.completedAt,
      });
    }

    await handleRecordQuizComplete(
      {
        id: `daily-attempt-${Date.now()}`,
        completedAt: result.completedAt,
        total: result.total,
        correct: result.score,
        gsFilter: 'All',
        mode: 'daily',
        difficulty: 'Mixed',
        durationSec: result.durationSec,
      },
      records
    );
  }

  async function handleRecordQuizComplete(
    attempt: QuizAttempt,
    records: QuestionAttemptRecord[]
  ) {
    const nextAttempts = await saveQuizAttempt(attempt);
    setQuizAttempts(nextAttempts);

    if (records.length > 0) {
      setQuestionRecords((prev) => {
        const next = [...records, ...prev].slice(0, 400);
        void saveQuestionRecords(next);
        return next;
      });

      // Automatically schedule spaced-repetition reminders for every wrong answer
      const wrongOnes = records.filter((r) => !r.isCorrect);
      if (wrongOnes.length > 0) {
        setReminders((prev) => {
          let next = [...prev];
          for (const wr of wrongOnes) {
            const existsIdx = next.findIndex(
              (r) =>
                !r.completed &&
                r.targetType === 'question' &&
                r.targetId === wr.questionId
            );
            const item: RevisionReminder = {
              id: `rem-miss-${wr.questionId}`,
              targetType: 'question',
              targetId: wr.questionId,
              title: wr.question.prompt.slice(0, 110),
              topicKey: wr.topicKey,
              gsPaper: wr.gsPaper,
              reason: `Incorrect in ${attempt.mode ?? 'practice'} quiz (${wr.topicLabel})`,
              intervalDays: 1,
              repetitions: 0,
              dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            };
            if (existsIdx >= 0) {
              next[existsIdx] = { ...next[existsIdx], ...item, id: next[existsIdx].id };
            } else {
              next = [item, ...next];
            }
          }
          void saveReminders(next);
          return next;
        });
      }
    }
  }

  function handleSaveMainsDraft(questionId: string, text: string) {
    setMainsDrafts((prev) => {
      const next = { ...prev, [questionId]: text };
      void saveMainsDrafts(next);
      return next;
    });
  }

  async function handleSubmitMainsAttempt(attempt: MainsAttempt) {
    setMainsAttempts((prev) => {
      const next = [attempt, ...prev].slice(0, 100);
      void saveMainsAttempts(next);
      return next;
    });
  }

  function handlePracticeTopic(topicKey: string, topicLabel: string) {
    const qs = generateTopicQuiz(articles, topicKey, 8);
    if (qs.length === 0) return;
    setQuizLaunchRequest({
      id: `topic-${Date.now()}`,
      mode: 'topic',
      title: `Topic Drill · ${topicLabel}`,
      questions: qs,
    });
    setPillar('practice');
  }

  function handlePracticeArticle(article: HtArticle) {
    handlePracticeTopic(article.syllabusMapping.topicKey, article.syllabusMapping.section);
  }

  function handleWriteMains(article: HtArticle) {
    setMainsLaunchRequest({
      id: `mains-${Date.now()}`,
      article,
    });
    setPillar('practice');
  }

  function handleLaunchRevisionTest(preset: RevisionTestPreset, count: number) {
    const built = generateRevisionTest({
      preset,
      maxQuestions: count,
      articles,
      questionRecords,
      weakTopicKeys: analytics.weakTopics.map((t) => t.topicKey),
      reminders,
      bookmarkedQuestions,
    });
    if (built.questions.length === 0) return;
    const labelMap: Record<RevisionTestPreset, string> = {
      smart: 'Smart Revision Test',
      mistakes: 'Mistakes Retest',
      weak: 'Weak Topics Drill',
      bookmarked: 'Bookmarked Questions Test',
    };
    setQuizLaunchRequest({
      id: `rev-${Date.now()}`,
      mode: preset === 'bookmarked' ? 'bookmarks' : 'revision',
      title: labelMap[preset],
      questions: built.questions,
    });
    setPillar('practice');
  }

  if (showDailyLanding) {
    return (
      <DailyQuizLanding
        articles={articles}
        profile={profile}
        existingResult={todayDailyResult}
        streakDays={analytics.streakDays}
        proxyUrl={proxyUrl}
        bookmarkedQuestionIds={bookmarkedQuestionIds}
        onUpdateProfile={handleUpdateProfile}
        onToggleBookmarkQuestion={toggleBookmarkQuestion}
        onCompleteDailyQuiz={handleCompleteDailyQuiz}
        onLeaderboardSnapshot={setLiveRankSnapshot}
        onEnterStudio={() => setShowDailyLanding(false)}
      />
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTitle}>UPSC Prep Studio</Text>
            <Text style={styles.brandSub}>
              Understand · Practice · Improve
            </Text>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              onPress={() => setShowDailyLanding(true)}
              style={({ pressed }) => [
                styles.rankPill,
                { transform: [{ scale: pressed ? 0.95 : 1 }] },
              ]}
            >
              <Text style={styles.rankPillText}>
                {globalRankSummary.userEntry
                  ? `🏆 Rank #${globalRankSummary.userEntry.rank}`
                  : '🏆 Daily Quiz'}
              </Text>
            </Pressable>
            <View style={styles.statPill}>
              <Text style={styles.statPillText}>
                {analytics.streakDays}d Streak
              </Text>
            </View>
            {analytics.dueRemindersCount > 0 ? (
              <Pressable
                onPress={() => setPillar('improve')}
                style={styles.duePill}
              >
                <Text style={styles.duePillText}>
                  {analytics.dueRemindersCount} Due
                </Text>
              </Pressable>
            ) : null}
            <View style={styles.livePill}>
              <Text style={styles.livePillText}>
                {isDemoData ? 'Starter' : `${articles.length} HT`}
              </Text>
            </View>
            <Pressable
              onPress={() => setSettingsOpen(true)}
              style={styles.gearBtn}
            >
              <Text style={styles.gearText}>⚙</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.pillarRow}>
          {PILLARS.map((p) => {
            const active = pillar === p.id;
            const theme = PILLAR_THEMES[p.id];
            return (
              <Pressable
                key={p.id}
                onPress={() => setPillar(p.id)}
                style={({ pressed }) => [
                  styles.pillarBtn,
                  active && {
                    backgroundColor: theme.color,
                    borderColor: theme.lightBorder,
                    borderTopColor: 'rgba(255,255,255,0.42)',
                    ...createButtonShadow(theme.glow, 'glow'),
                  },
                  {
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                    opacity: pressed ? 0.94 : 1,
                  },
                  Platform.OS === 'web' && ({ cursor: 'pointer', transition: 'all 160ms ease' } as object),
                ]}
              >
                <View style={styles.pillarInner}>
                  <View
                    style={[
                      styles.pillarIconBox,
                      active
                        ? { backgroundColor: 'rgba(255,255,255,0.22)' }
                        : { backgroundColor: 'rgba(255,255,255,0.08)' },
                    ]}
                  >
                    <Text style={styles.pillarIcon}>{theme.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.pillarStep,
                        active && { color: 'rgba(255,255,255,0.88)' },
                      ]}
                    >
                      {p.step}
                    </Text>
                    <Text
                      style={[styles.pillarTitle, active && styles.pillarTitleActive]}
                      numberOfLines={1}
                    >
                      {p.title}
                    </Text>
                    <Text
                      style={[
                        styles.pillarSub,
                        active && { color: theme.softText },
                      ]}
                      numberOfLines={1}
                    >
                      {p.subtitle}
                    </Text>
                  </View>
                </View>
                {active ? <View style={styles.pillarActiveBar} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.main}>
        {pillar === 'understand' && (
          <UnderstandScreen
            articles={articles}
            loading={loading}
            isDemoData={isDemoData}
            statusMessage={statusMessage}
            bookmarkIds={bookmarkIds}
            onRefresh={() => void syncLiveFeeds()}
            onSelectArticle={setSelectedArticle}
            onToggleBookmark={toggleBookmarkArticle}
            onPracticeTopic={handlePracticeTopic}
            onWriteMains={handleWriteMains}
          />
        )}

        {pillar === 'practice' && (
          <PracticeScreen
            articles={articles}
            bookmarkedQuestionIds={bookmarkedQuestionIds}
            mainsAttempts={mainsAttempts}
            mainsDrafts={mainsDrafts}
            settings={settings}
            proxyUrl={proxyUrl}
            quizLaunchRequest={quizLaunchRequest}
            mainsLaunchRequest={mainsLaunchRequest}
            onClearQuizLaunch={() => setQuizLaunchRequest(null)}
            onClearMainsLaunch={() => setMainsLaunchRequest(null)}
            onToggleBookmarkQuestion={toggleBookmarkQuestion}
            onRecordQuizComplete={handleRecordQuizComplete}
            onSaveMainsDraft={handleSaveMainsDraft}
            onSubmitMainsAttempt={handleSubmitMainsAttempt}
          />
        )}

        {pillar === 'improve' && (
          <ImproveScreen
            articles={articles}
            bookmarkedArticles={bookmarks}
            bookmarkedQuestions={bookmarkedQuestions}
            questionRecords={questionRecords}
            quizAttempts={quizAttempts}
            mainsAttempts={mainsAttempts}
            reminders={reminders}
            settings={settings}
            onOpenSettings={() => setSettingsOpen(true)}
            onSelectArticle={setSelectedArticle}
            onToggleBookmarkArticle={toggleBookmarkArticle}
            onToggleBookmarkQuestion={toggleBookmarkQuestion}
            onUpdateQuestionNote={handleUpdateQuestionNote}
            onLaunchRevisionTest={handleLaunchRevisionTest}
            onPracticeTopic={handlePracticeTopic}
            onMarkReminderReviewed={handleMarkReminderReviewed}
            onSnoozeReminder={handleSnoozeReminder}
            onDeleteReminder={handleDeleteReminder}
            onAddManualReminder={handleAddManualReminder}
          />
        )}
      </View>

      <ArticleModal
        article={selectedArticle}
        bookmarked={selectedArticle ? bookmarkIds.has(selectedArticle.id) : false}
        onClose={() => setSelectedArticle(null)}
        onToggleBookmark={toggleBookmarkArticle}
        onEnhanceAi={handleEnhanceAi}
        onPracticeArticle={handlePracticeArticle}
        onWriteMains={handleWriteMains}
        onScheduleReminder={handleScheduleArticleReminder}
      />

      <SettingsModal
        visible={settingsOpen}
        proxyUrl={proxyUrl}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaveProxyUrl={handleSaveProxy}
        onSaveSettings={handleSaveSettings}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.primary },
  topBar: {
    backgroundColor: COLORS.primary,
    paddingTop: Platform.OS === 'android' ? 28 : 10,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  topBarInner: {
    maxWidth: 1140,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  brandTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  brandSub: { color: '#94A3B8', fontSize: 11.5, marginTop: 1, fontWeight: '500' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  rankPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  rankPillText: { color: '#FEF3C7', fontSize: 11, fontWeight: '800' },
  statPill: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(165, 180, 252, 0.35)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statPillText: { color: '#C7D2FE', fontSize: 11, fontWeight: '700' },
  duePill: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(252, 211, 77, 0.45)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  duePillText: { color: '#FDE68A', fontSize: 11, fontWeight: '700' },
  livePill: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  livePillText: { color: '#6EE7B7', fontSize: 11, fontWeight: '700' },
  gearBtn: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearText: { color: '#FFFFFF', fontSize: 14 },
  pillarRow: {
    maxWidth: 1140,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  pillarBtn: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
    pillarInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    pillarIconBox: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pillarIcon: { fontSize: 16 },
    pillarStep: {
      color: '#94A3B8',
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    pillarTitle: { color: '#F1F5F9', fontSize: 13.5, fontWeight: '800', marginTop: 1 },
    pillarTitleActive: { color: '#FFFFFF' },
    pillarSub: { color: '#94A3B8', fontSize: 10.5, fontWeight: '500', marginTop: 1 },
    pillarActiveBar: {
      position: 'absolute',
      bottom: 0,
      left: 14,
      right: 14,
      height: 3,
      borderTopLeftRadius: 3,
      borderTopRightRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.75)',
    },
    main: { flex: 1, backgroundColor: COLORS.bg },
  });
