import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type {
  BookmarkedQuestion,
  GsPaper,
  HtArticle,
  ImproveSubTab,
  MainsAttempt,
  QuestionAttemptRecord,
  QuizAttempt,
  QuizQuestion,
  RevisionReminder,
  RevisionTestPreset,
  StudySettings,
} from '../types';
import { computePerformanceAnalytics } from '../services/analytics';
import { generateRevisionTest } from '../services/quizGenerator';
import { COLORS, GS_BADGE_STYLES } from '../theme';
import { DifficultyBadge, GsBadge, MasteryBadge, PyqBadge } from '../components/PillBadges';

interface ImproveScreenProps {
  articles: HtArticle[];
  bookmarkedArticles: HtArticle[];
  bookmarkedQuestions: BookmarkedQuestion[];
  questionRecords: QuestionAttemptRecord[];
  quizAttempts: QuizAttempt[];
  mainsAttempts: MainsAttempt[];
  reminders: RevisionReminder[];
  settings: StudySettings;
  onOpenSettings: () => void;
  onSelectArticle: (article: HtArticle) => void;
  onToggleBookmarkArticle: (article: HtArticle) => void;
  onToggleBookmarkQuestion: (question: QuizQuestion) => void;
  onUpdateQuestionNote: (questionId: string, note: string) => void;
  onLaunchRevisionTest: (preset: RevisionTestPreset, count: number) => void;
  onPracticeTopic: (topicKey: string, topicLabel: string) => void;
  onMarkReminderReviewed: (reminderId: string) => void;
  onSnoozeReminder: (reminderId: string, days: number) => void;
  onDeleteReminder: (reminderId: string) => void;
  onAddManualReminder: (title: string, gsPaper: GsPaper, days: number) => void;
}

function formatDueLabel(iso: string): { label: string; overdue: boolean; dueToday: boolean } {
  const ts = Date.parse(iso);
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);

  if (ts < startToday.getTime()) {
    const daysAgo = Math.max(1, Math.round((startToday.getTime() - ts) / 86400000));
    return { label: `Overdue ${daysAgo}d`, overdue: true, dueToday: true };
  }
  if (ts <= endToday.getTime()) {
    return { label: 'Due Today', overdue: false, dueToday: true };
  }
  const daysLeft = Math.max(1, Math.ceil((ts - endToday.getTime()) / 86400000));
  return { label: `In ${daysLeft}d`, overdue: false, dueToday: false };
}

export default function ImproveScreen({
  articles,
  bookmarkedArticles,
  bookmarkedQuestions,
  questionRecords,
  quizAttempts,
  mainsAttempts,
  reminders,
  settings,
  onOpenSettings,
  onSelectArticle,
  onToggleBookmarkArticle,
  onToggleBookmarkQuestion,
  onUpdateQuestionNote,
  onLaunchRevisionTest,
  onPracticeTopic,
  onMarkReminderReviewed,
  onSnoozeReminder,
  onDeleteReminder,
  onAddManualReminder,
}: ImproveScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [subTab, setSubTab] = useState<ImproveSubTab>('dashboard');
  const [preset, setPreset] = useState<RevisionTestPreset>('smart');
  const [bookmarkView, setBookmarkView] = useState<'questions' | 'articles'>('questions');
  const [expandedQId, setExpandedQId] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualPaper, setManualPaper] = useState<GsPaper>('GS-II');
  const [manualDays, setManualDays] = useState<1 | 3 | 7>(1);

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

  const previewRevision = useMemo(
    () =>
      generateRevisionTest({
        preset,
        maxQuestions: 10,
        articles,
        questionRecords,
        weakTopicKeys: analytics.weakTopics.map((t) => t.topicKey),
        reminders,
        bookmarkedQuestions,
      }),
    [preset, articles, questionRecords, analytics.weakTopics, reminders, bookmarkedQuestions]
  );

  const activeReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.completed)
        .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt)),
    [reminders]
  );

  const dueReminders = activeReminders.filter((r) => formatDueLabel(r.dueAt).dueToday);
  const upcomingReminders = activeReminders.filter(
    (r) => !formatDueLabel(r.dueAt).dueToday
  );

  const goalPct = Math.min(
    100,
    Math.round((analytics.todayQuestions / Math.max(settings.dailyMcqGoal, 1)) * 100)
  );

  function handleAddReminder() {
    const clean = manualTitle.trim();
    if (!clean) return;
    onAddManualReminder(clean, manualPaper, manualDays);
    setManualTitle('');
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Hero */}
      <View style={styles.heroCard}>
        <View style={{ flex: 1, minWidth: 240, gap: 5 }}>
          <Text style={styles.heroEyebrow}>PILLAR 3 · IMPROVE</Text>
          <Text style={styles.heroTitle}>Performance Dashboard &amp; Smart Revision</Text>
          <Text style={styles.heroSub}>
            Track accuracy by GS paper and difficulty, pinpoint weak topics, clear spaced-repetition reminders, and launch auto-generated revision tests.
          </Text>
        </View>
        <View style={styles.heroActions}>
          <Pressable
            onPress={() => onLaunchRevisionTest('smart', 10)}
            style={styles.heroPrimaryBtn}
          >
            <Text style={styles.heroPrimaryText}>⚡ Auto Revision Test</Text>
          </Pressable>
          <Pressable onPress={onOpenSettings} style={styles.heroGhostBtn}>
            <Text style={styles.heroGhostText}>⚙ Settings</Text>
          </Pressable>
        </View>
      </View>

      {/* Sub Tabs */}
      <View style={styles.subTabs}>
        {(
          [
            { id: 'dashboard', label: 'Dashboard' },
            {
              id: 'weak',
              label: `Weak Topics (${analytics.weakTopics.length})`,
            },
            {
              id: 'reminders',
              label: `Reminders (${dueReminders.length} due)`,
            },
            {
              id: 'bookmarks',
              label: `Bookmarks (${bookmarkedQuestions.length + bookmarkedArticles.length})`,
            },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setSubTab(item.id)}
            style={[styles.subTab, subTab === item.id && styles.subTabActive]}
          >
            <Text
              style={[styles.subTabText, subTab === item.id && styles.subTabTextActive]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* SUB-VIEW 1: DASHBOARD + AUTO REVISION TEST */}
      {subTab === 'dashboard' && (
        <View style={styles.stack}>
          {/* KPI Grid */}
          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, isWide && styles.kpiWide]}>
              <Text style={styles.kpiLabel}>OVERALL ACCURACY</Text>
              <Text style={[styles.kpiValue, { color: COLORS.accentText }]}>
                {analytics.totalQuestions > 0 ? `${analytics.overallAccuracy}%` : '—'}
              </Text>
              <Text style={styles.kpiSub}>
                {analytics.totalCorrect}/{analytics.totalQuestions} MCQs right
              </Text>
            </View>

            <View style={[styles.kpiCard, isWide && styles.kpiWide]}>
              <Text style={styles.kpiLabel}>STUDY STREAK</Text>
              <Text style={[styles.kpiValue, { color: COLORS.indigoText }]}>
                {analytics.streakDays}d
              </Text>
              <Text style={styles.kpiSub}>
                Today: {analytics.todayQuestions}/{settings.dailyMcqGoal} goal ({goalPct}%)
              </Text>
            </View>

            <View style={[styles.kpiCard, isWide && styles.kpiWide]}>
              <Text style={styles.kpiLabel}>MAINS ANSWERS</Text>
              <Text style={styles.kpiValue}>{analytics.mainsCount}</Text>
              <Text style={styles.kpiSub}>
                {analytics.mainsCount > 0
                  ? `Avg self-score: ${analytics.avgMainsSelfScore}%`
                  : 'Write your first answer'}
              </Text>
            </View>

            <View style={[styles.kpiCard, isWide && styles.kpiWide]}>
              <Text style={styles.kpiLabel}>DUE REVISIONS</Text>
              <Text
                style={[
                  styles.kpiValue,
                  dueReminders.length > 0 && { color: COLORS.amberText },
                ]}
              >
                {dueReminders.length}
              </Text>
              <Text style={styles.kpiSub}>
                {analytics.unresolvedMistakes} unresolved mistake
                {analytics.unresolvedMistakes === 1 ? '' : 's'}
              </Text>
            </View>
          </View>

          {/* Daily Goal Bar */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Daily Study Goal</Text>
              <Text style={styles.goalStat}>
                {analytics.todayQuestions} / {settings.dailyMcqGoal} MCQs · Slot {settings.dailyReminderTime}
              </Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${goalPct}%`, backgroundColor: COLORS.accent }]} />
            </View>
          </View>

          {/* Auto-Generated Revision Test Builder */}
          <View style={styles.autoTestCard}>
            <Text style={styles.autoEyebrow}>AUTOMATICALLY GENERATED REVISION TEST</Text>
            <Text style={styles.autoTitle}>Personalized Smart Test Builder</Text>
            <Text style={styles.autoSub}>
              Automatically mixes your wrong answers, lowest-accuracy topics, due reminders, and bookmarked questions into a focused revision test.
            </Text>

            <View style={styles.chipsWrap}>
              {(
                [
                  { id: 'smart', label: 'Smart Mix (Recommended)' },
                  { id: 'mistakes', label: `Mistakes (${analytics.unresolvedMistakes})` },
                  { id: 'weak', label: `Weak Topics (${analytics.weakTopics.length})` },
                  { id: 'bookmarked', label: `Bookmarked (${bookmarkedQuestions.length})` },
                ] as const
              ).map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => setPreset(opt.id)}
                  style={[styles.presetChip, preset === opt.id && styles.presetChipActive]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      preset === opt.id && { color: '#FFFFFF' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.mixSummaryRow}>
              <Text style={styles.mixBadge}>
                {previewRevision.questions.length} Qs ready
              </Text>
              <Text style={styles.mixDetail}>
                {previewRevision.counts.mistakes} mistakes ·{' '}
                {previewRevision.counts.weakTopics} weak-topic ·{' '}
                {previewRevision.counts.reminders} due ·{' '}
                {previewRevision.counts.bookmarks} bookmarked
              </Text>
            </View>

            <Pressable
              onPress={() => onLaunchRevisionTest(preset, 10)}
              disabled={previewRevision.questions.length === 0}
              style={[
                styles.launchBtn,
                previewRevision.questions.length === 0 && { opacity: 0.45 },
              ]}
            >
              <Text style={styles.launchBtnText}>
                Start Auto-Generated Revision Test →
              </Text>
            </Pressable>
          </View>

          {/* Breakdown Charts */}
          <View style={[styles.twoCol, isWide && { flexDirection: 'row' }]}>
            <View style={[styles.card, isWide && { flex: 1 }]}>
              <Text style={styles.cardTitle}>Accuracy by GS Paper</Text>
              {analytics.byPaper.map((row) => {
                const gsStyle = GS_BADGE_STYLES[row.paper];
                return (
                  <View key={row.paper} style={styles.chartRow}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.chartLabel}>{row.paper}</Text>
                      <Text style={styles.chartVal}>
                        {row.attempted > 0
                          ? `${row.accuracy}% (${row.correct}/${row.attempted})`
                          : 'No attempts'}
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${row.attempted > 0 ? row.accuracy : 0}%`,
                            backgroundColor: gsStyle.bar,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={[styles.card, isWide && { flex: 1 }]}>
              <Text style={styles.cardTitle}>Accuracy by Difficulty</Text>
              {analytics.byDifficulty.map((row) => {
                const barColor =
                  row.difficulty === 'Easy'
                    ? COLORS.accent
                    : row.difficulty === 'Moderate'
                      ? COLORS.amber
                      : COLORS.red;
                return (
                  <View key={row.difficulty} style={styles.chartRow}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.chartLabel}>{row.difficulty}</Text>
                      <Text style={styles.chartVal}>
                        {row.attempted > 0
                          ? `${row.accuracy}% (${row.correct}/${row.attempted})`
                          : 'No attempts'}
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${row.attempted > 0 ? row.accuracy : 0}%`,
                            backgroundColor: barColor,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Recent Activity */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Recent Practice Activity ({quizAttempts.length + mainsAttempts.length})
            </Text>
            {quizAttempts.length === 0 && mainsAttempts.length === 0 ? (
              <Text style={styles.muted}>
                Complete a Daily MCQ quiz, PYQ drill, or Mains answer in Pillar 2 to populate your timeline.
              </Text>
            ) : (
              <View style={styles.stackTight}>
                {quizAttempts.slice(0, 6).map((att) => {
                  const pct = Math.round((att.correct / Math.max(att.total, 1)) * 100);
                  return (
                    <View key={att.id} style={styles.activityRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.activityTitle}>
                          {(att.mode ?? 'daily').toUpperCase()} · {att.gsFilter} ({att.difficulty ?? 'Mixed'})
                        </Text>
                        <Text style={styles.activitySub}>
                          {att.correct}/{att.total} correct ·{' '}
                          {new Date(att.completedAt).toLocaleString('en-IN')}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.activityPct,
                          pct < 55 && { color: COLORS.redText },
                        ]}
                      >
                        {pct}%
                      </Text>
                    </View>
                  );
                })}
                {mainsAttempts.slice(0, 3).map((m) => (
                  <View key={m.id} style={styles.activityRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityTitle} numberOfLines={1}>
                        MAINS · {m.gsPaper} · {m.questionTitle}
                      </Text>
                      <Text style={styles.activitySub}>
                        {m.wordCount}/{m.targetWords} words ·{' '}
                        {new Date(m.submittedAt).toLocaleString('en-IN')}
                      </Text>
                    </View>
                    <Text style={[styles.activityPct, { color: COLORS.indigoText }]}>
                      {m.selfScore}%
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* SUB-VIEW 2: WEAK TOPIC IDENTIFICATION */}
      {subTab === 'weak' && (
        <View style={styles.stack}>
          {analytics.topicMastery.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No topic telemetry yet</Text>
              <Text style={styles.muted}>
                Answer a few MCQs in Pillar 2 (Practice). This engine automatically detects weak syllabus areas and prescribes static reading + targeted drills.
              </Text>
              <Pressable
                onPress={() => onLaunchRevisionTest('smart', 5)}
                style={styles.launchBtn}
              >
                <Text style={styles.launchBtnText}>Take 5-Question Diagnostic →</Text>
              </Pressable>
            </View>
          ) : (
            analytics.topicMastery.map((topic) => (
              <View key={topic.topicKey} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.badgeRow}>
                    <GsBadge paper={topic.gsPaper} />
                    <Text style={styles.codeTag}>{topic.syllabusCode}</Text>
                    <MasteryBadge status={topic.status} />
                  </View>
                  <Text style={styles.topicPct}>{topic.accuracy}%</Text>
                </View>

                <Text style={styles.topicTitle}>{topic.topicLabel}</Text>
                <Text style={styles.activitySub}>
                  {topic.correct} correct · {topic.wrong} incorrect out of {topic.attempted} attempts
                </Text>

                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${topic.accuracy}%`,
                        backgroundColor:
                          topic.status === 'Needs Focus'
                            ? COLORS.red
                            : topic.status === 'Developing'
                              ? COLORS.amber
                              : COLORS.accent,
                      },
                    ]}
                  />
                </View>

                <View style={styles.staticAdviceBox}>
                  <Text style={styles.staticAdviceLbl}>RECOMMENDED STATIC REVISION</Text>
                  <Text style={styles.staticAdviceTxt}>{topic.recommendedStatic}</Text>
                </View>

                <Pressable
                  onPress={() => onPracticeTopic(topic.topicKey, topic.topicLabel)}
                  style={styles.fixBtn}
                >
                  <Text style={styles.fixBtnText}>
                    {topic.status === 'Strong'
                      ? 'Reinforce Topic →'
                      : 'Fix This Weak Topic →'}
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </View>
      )}

      {/* SUB-VIEW 3: SPACED-REPETITION REVISION REMINDERS */}
      {subTab === 'reminders' && (
        <View style={styles.stack}>
          {/* Quick add manual reminder */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Schedule a Revision Reminder</Text>
            <Text style={styles.muted}>
              Wrong answers and bookmarked items are queued automatically using spaced repetition (1 → 3 → 7 → 14 → 30 days). You can also add custom topics below.
            </Text>
            <TextInput
              value={manualTitle}
              onChangeText={setManualTitle}
              placeholder="e.g., Revise Article 282 & 15th Finance Commission grants"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />
            <View style={styles.chipsWrap}>
              {(['GS-I', 'GS-II', 'GS-III', 'GS-IV'] as GsPaper[]).map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setManualPaper(p)}
                  style={[styles.smallChip, manualPaper === p && styles.smallChipActive]}
                >
                  <Text
                    style={[
                      styles.smallChipText,
                      manualPaper === p && { color: '#FFFFFF' },
                    ]}
                  >
                    {p}
                  </Text>
                </Pressable>
              ))}
              {([1, 3, 7] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setManualDays(d)}
                  style={[styles.smallChip, manualDays === d && styles.smallChipIndigo]}
                >
                  <Text
                    style={[
                      styles.smallChipText,
                      manualDays === d && { color: '#FFFFFF' },
                    ]}
                  >
                    In {d}d
                  </Text>
                </Pressable>
              ))}
              <Pressable onPress={handleAddReminder} style={styles.addBtn}>
                <Text style={styles.addBtnText}>+ Add Reminder</Text>
              </Pressable>
            </View>
          </View>

          {/* Due & Overdue */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Due &amp; Overdue ({dueReminders.length})</Text>
            {dueReminders.length === 0 ? (
              <Text style={styles.muted}>
                All caught up for today! Bookmark a note or take a quiz to queue new revisions.
              </Text>
            ) : (
              dueReminders.map((rem) => {
                const status = formatDueLabel(rem.dueAt);
                return (
                  <View key={rem.id} style={styles.remRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.badgeRow}>
                        <GsBadge paper={rem.gsPaper} />
                        <Text
                          style={[
                            styles.dueTag,
                            status.overdue ? styles.overdueTag : styles.todayTag,
                          ]}
                        >
                          {status.label}
                        </Text>
                        <Text style={styles.intervalTag}>
                          Step {rem.repetitions + 1} · {rem.intervalDays}d
                        </Text>
                      </View>
                      <Text style={styles.remTitle}>{rem.title}</Text>
                      <Text style={styles.activitySub}>{rem.reason}</Text>
                    </View>
                    <View style={styles.remActions}>
                      <Pressable
                        onPress={() => onMarkReminderReviewed(rem.id)}
                        style={styles.doneBtn}
                      >
                        <Text style={styles.doneBtnText}>✓ Revised</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => onSnoozeReminder(rem.id, 1)}
                        style={styles.snoozeBtn}
                      >
                        <Text style={styles.snoozeBtnText}>+1d</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => onDeleteReminder(rem.id)}
                        style={styles.delBtn}
                      >
                        <Text style={styles.delBtnText}>✕</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* Upcoming */}
          {upcomingReminders.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Upcoming ({upcomingReminders.length})</Text>
              {upcomingReminders.map((rem) => {
                const status = formatDueLabel(rem.dueAt);
                return (
                  <View key={rem.id} style={styles.remRow}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.badgeRow}>
                        <GsBadge paper={rem.gsPaper} />
                        <Text style={styles.upcomingTag}>{status.label}</Text>
                      </View>
                      <Text style={styles.remTitle}>{rem.title}</Text>
                      <Text style={styles.activitySub}>{rem.reason}</Text>
                    </View>
                    <Pressable
                      onPress={() => onDeleteReminder(rem.id)}
                      style={styles.delBtn}
                    >
                      <Text style={styles.delBtnText}>✕</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* SUB-VIEW 4: BOOKMARKED QUESTIONS + SAVED ARTICLES */}
      {subTab === 'bookmarks' && (
        <View style={styles.stack}>
          <View style={styles.rowBetween}>
            <View style={styles.togglePill}>
              <Pressable
                onPress={() => setBookmarkView('questions')}
                style={[
                  styles.toggleOpt,
                  bookmarkView === 'questions' && styles.toggleOptActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleTxt,
                    bookmarkView === 'questions' && styles.toggleTxtActive,
                  ]}
                >
                  Questions ({bookmarkedQuestions.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setBookmarkView('articles')}
                style={[
                  styles.toggleOpt,
                  bookmarkView === 'articles' && styles.toggleOptActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleTxt,
                    bookmarkView === 'articles' && styles.toggleTxtActive,
                  ]}
                >
                  Articles ({bookmarkedArticles.length})
                </Text>
              </Pressable>
            </View>

            {bookmarkView === 'questions' && bookmarkedQuestions.length > 0 && (
              <Pressable
                onPress={() => onLaunchRevisionTest('bookmarked', 15)}
                style={styles.practiceBmBtn}
              >
                <Text style={styles.launchBtnText}>
                  Practice Saved ({bookmarkedQuestions.length}) →
                </Text>
              </Pressable>
            )}
          </View>

          {bookmarkView === 'questions' ? (
            bookmarkedQuestions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No bookmarked questions yet</Text>
                <Text style={styles.muted}>
                  Tap ☆ Bookmark on any Daily MCQ or PYQ-linked question in Pillar 2 to keep it here with personal notes.
                </Text>
              </View>
            ) : (
              bookmarkedQuestions.map((bm) => {
                const q = bm.question;
                const expanded = expandedQId === q.id;
                return (
                  <View key={q.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <View style={styles.badgeRow}>
                        <GsBadge paper={q.gsPaper} />
                        <DifficultyBadge level={q.difficulty} />
                        {q.isPyqLinked ? <PyqBadge /> : null}
                      </View>
                      <Pressable
                        onPress={() => onToggleBookmarkQuestion(q)}
                        style={styles.removeBtn}
                      >
                        <Text style={styles.removeText}>Remove</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.topicTitle}>{q.prompt}</Text>
                    {q.statements?.map((st, idx) => (
                      <Text key={idx} style={styles.activitySub}>
                        {idx + 1}. {st}
                      </Text>
                    ))}
                    <TextInput
                      value={bm.note}
                      onChangeText={(txt) => onUpdateQuestionNote(q.id, txt)}
                      placeholder="Add your personal revision note or mnemonic..."
                      placeholderTextColor="#94A3B8"
                      style={styles.noteInput}
                    />
                    <Pressable
                      onPress={() => setExpandedQId(expanded ? null : q.id)}
                      style={styles.revealBtn}
                    >
                      <Text style={styles.revealText}>
                        {expanded ? 'Hide Explanations' : 'Show Correct Answer & All Option Explanations'}
                      </Text>
                    </Pressable>
                    {expanded && (
                      <View style={styles.expBox}>
                        {q.options.map((opt, idx) => (
                          <Text
                            key={idx}
                            style={[
                              styles.expLine,
                              idx === q.correctIndex && {
                                color: COLORS.accentText,
                                fontWeight: '700',
                              },
                            ]}
                          >
                            {String.fromCharCode(65 + idx)}. {opt} —{' '}
                            {q.optionExplanations?.[idx] ?? q.explanation}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })
            )
          ) : bookmarkedArticles.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No saved articles yet</Text>
              <Text style={styles.muted}>
                Tap ☆ on any current affairs report in Pillar 1 to save it here for offline revision.
              </Text>
            </View>
          ) : (
            bookmarkedArticles.map((art) => (
              <Pressable
                key={art.id}
                onPress={() => onSelectArticle(art)}
                style={styles.savedArtRow}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.badgeRow}>
                    <GsBadge paper={art.gsPaper} />
                    <Text style={styles.codeTag}>{art.syllabusMapping.syllabusCode}</Text>
                  </View>
                  <Text style={styles.remTitle}>{art.title}</Text>
                </View>
                <Pressable
                  onPress={() => onToggleBookmarkArticle(art)}
                  style={styles.removeBtn}
                >
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </Pressable>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 1120, width: '100%', alignSelf: 'center' },
  heroCard: {
    backgroundColor: '#064E3B',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
  },
  heroEyebrow: { color: '#6EE7B7', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  heroSub: { color: '#D1FAE5', fontSize: 13, lineHeight: 19 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  heroPrimaryBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroPrimaryText: { color: '#022C22', fontSize: 13, fontWeight: '800' },
  heroGhostBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroGhostText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  subTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#E2E8F0',
    padding: 4,
    borderRadius: 12,
    gap: 4,
    alignSelf: 'flex-start',
  },
  subTab: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 9 },
  subTabActive: { backgroundColor: '#FFFFFF' },
  subTabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  subTabTextActive: { color: COLORS.ink, fontWeight: '800' },
  stack: { gap: 12 },
  stackTight: { gap: 8 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 4,
  },
  kpiWide: { minWidth: 220 },
  kpiLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, color: COLORS.muted },
  kpiValue: { fontSize: 28, fontWeight: '800', color: COLORS.ink },
  kpiSub: { fontSize: 12, color: COLORS.muted, fontWeight: '500' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink },
  goalStat: { fontSize: 12, fontWeight: '700', color: COLORS.accentText },
  rowBetween: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  barTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 999 },
  autoTestCard: {
    backgroundColor: COLORS.indigoSoft,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
    padding: 18,
    gap: 10,
  },
  autoEyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, color: COLORS.indigo },
  autoTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  autoSub: { fontSize: 13, color: COLORS.inkSoft, lineHeight: 19 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
  },
  presetChipActive: { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo },
  presetText: { fontSize: 12, fontWeight: '700', color: COLORS.indigoText },
  mixSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  mixBadge: {
    backgroundColor: '#FFFFFF',
    color: COLORS.indigoText,
    fontSize: 11.5,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mixDetail: { fontSize: 12, color: COLORS.inkSoft, fontWeight: '600' },
  launchBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.indigo,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  launchBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  twoCol: { gap: 12 },
  chartRow: { gap: 4 },
  chartLabel: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  chartVal: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  muted: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  activityTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink },
  activitySub: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  activityPct: { fontSize: 15, fontWeight: '800', color: COLORS.accentText },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 28,
    gap: 10,
    alignItems: 'flex-start',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  codeTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.indigoText,
    backgroundColor: COLORS.indigoSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  topicPct: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  topicTitle: { fontSize: 15.5, fontWeight: '700', color: COLORS.ink, lineHeight: 22 },
  staticAdviceBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 2,
  },
  staticAdviceLbl: { fontSize: 9.5, fontWeight: '800', color: COLORS.muted, letterSpacing: 0.5 },
  staticAdviceTxt: { fontSize: 12.5, color: COLORS.inkSoft, fontWeight: '600' },
  fixBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  fixBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  smallChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  smallChipIndigo: { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo },
  smallChipText: { fontSize: 11.5, fontWeight: '700', color: COLORS.muted },
  addBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  remRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  dueTag: {
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  overdueTag: { backgroundColor: COLORS.redSoft, color: COLORS.redText },
  todayTag: { backgroundColor: COLORS.amberSoft, color: COLORS.amberText },
  upcomingTag: {
    backgroundColor: COLORS.blueSoft,
    color: COLORS.blueText,
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  intervalTag: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  remTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink, lineHeight: 20 },
  remActions: { flexDirection: 'row', gap: 6 },
  doneBtn: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  doneBtnText: { fontSize: 11.5, fontWeight: '700', color: COLORS.accentText },
  snoozeBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  snoozeBtnText: { fontSize: 11.5, fontWeight: '700', color: COLORS.ink },
  delBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  delBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.muted },
  togglePill: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    padding: 3,
    borderRadius: 10,
    gap: 3,
  },
  toggleOpt: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  toggleOptActive: { backgroundColor: '#FFFFFF' },
  toggleTxt: { fontSize: 12, fontWeight: '600', color: '#475569' },
  toggleTxtActive: { color: COLORS.ink, fontWeight: '800' },
  practiceBmBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  removeBtn: {
    backgroundColor: COLORS.redSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  removeText: { fontSize: 11.5, fontWeight: '700', color: COLORS.redText },
  noteInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12.5,
    color: COLORS.ink,
  },
  revealBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.indigoSoft,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  revealText: { fontSize: 11.5, fontWeight: '700', color: COLORS.indigoText },
  expBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  expLine: { fontSize: 12, color: COLORS.inkSoft, lineHeight: 17 },
  savedArtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
});

