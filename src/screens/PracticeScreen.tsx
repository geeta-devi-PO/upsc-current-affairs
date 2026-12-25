import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  DifficultyLevel,
  GsPaper,
  HtArticle,
  MainsAttempt,
  MainsLaunchRequest,
  PracticeSubTab,
  QuestionAttemptRecord,
  QuizAttempt,
  QuizLaunchRequest,
  QuizQuestion,
  StudySettings,
} from '../types';
import { generatePyqQuiz, generateUpscQuiz } from '../services/quizGenerator';
import { PYQ_LINKED_BANK } from '../data/pyqBank';
import MainsPracticePanel from './MainsPracticePanel';
import { COLORS, DIFFICULTY_STYLES, GS_BADGE_STYLES, PILLAR_THEMES } from '../theme';
import { DifficultyBadge, GsBadge, PyqBadge } from '../components/PillBadges';
import {
  EngageButton,
  FilterChip,
  SegmentedTabs,
} from '../components/InteractiveButton';

interface PracticeScreenProps {
  articles: HtArticle[];
  bookmarkedQuestionIds: Set<string>;
  mainsAttempts: MainsAttempt[];
  mainsDrafts: Record<string, string>;
  settings: StudySettings;
  proxyUrl: string;
  quizLaunchRequest: QuizLaunchRequest | null;
  mainsLaunchRequest: MainsLaunchRequest | null;
  onClearQuizLaunch: () => void;
  onClearMainsLaunch: () => void;
  onToggleBookmarkQuestion: (question: QuizQuestion) => void;
  onRecordQuizComplete: (
    attempt: QuizAttempt,
    records: QuestionAttemptRecord[]
  ) => Promise<void>;
  onSaveMainsDraft: (questionId: string, text: string) => void;
  onSubmitMainsAttempt: (attempt: MainsAttempt) => Promise<void>;
}

const PAPER_FILTERS: ('All' | GsPaper)[] = ['All', 'GS-I', 'GS-II', 'GS-III', 'GS-IV'];
const DIFFICULTY_FILTERS: ('Mixed' | DifficultyLevel)[] = [
  'Mixed',
  'Easy',
  'Moderate',
  'Hard',
];

const ORIGIN_LABEL: Record<NonNullable<QuizQuestion['revisionOrigin']>, string> = {
  mistake: 'Previous Mistake',
  'weak-topic': 'Weak Topic',
  reminder: 'Due Revision',
  bookmark: 'Bookmarked',
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PracticeScreen({
  articles,
  bookmarkedQuestionIds,
  mainsAttempts,
  mainsDrafts,
  settings,
  proxyUrl,
  quizLaunchRequest,
  mainsLaunchRequest,
  onClearQuizLaunch,
  onClearMainsLaunch,
  onToggleBookmarkQuestion,
  onRecordQuizComplete,
  onSaveMainsDraft,
  onSubmitMainsAttempt,
}: PracticeScreenProps) {
  const [subTab, setSubTab] = useState<PracticeSubTab>('daily');
  const [gsFilter, setGsFilter] = useState<'All' | GsPaper>('All');
  const [difficulty, setDifficulty] = useState<'Mixed' | DifficultyLevel>('Mixed');
  const [questionCount, setQuestionCount] = useState<5 | 10 | 15>(10);
  const [includePyqMix, setIncludePyqMix] = useState(true);

  // Active quiz session state
  const [sessionTitle, setSessionTitle] = useState('Daily UPSC Practice');
  const [sessionMode, setSessionMode] = useState<QuizAttempt['mode']>('daily');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [expandedPyqId, setExpandedPyqId] = useState<string | null>(null);

  const previewPyqList = useMemo(
    () =>
      PYQ_LINKED_BANK.filter(
        (q) =>
          (gsFilter === 'All' ? true : q.gsPaper === gsFilter) &&
          (difficulty === 'Mixed' ? true : q.difficulty === difficulty)
      ),
    [gsFilter, difficulty]
  );

  // Respond to external quiz launches (from Pillar 1 or Pillar 3)
  useEffect(() => {
    if (!quizLaunchRequest) return;
    setSessionTitle(quizLaunchRequest.title);
    setSessionMode(quizLaunchRequest.mode);
    setQuestions(quizLaunchRequest.questions);
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setElapsedSec(0);
    if (quizLaunchRequest.mode === 'pyq') setSubTab('pyq');
    else setSubTab('daily');
    onClearQuizLaunch();
  }, [quizLaunchRequest, onClearQuizLaunch]);

  // Respond to external mains launches (from Pillar 1 ArticleModal)
  useEffect(() => {
    if (!mainsLaunchRequest) return;
    setQuestions([]);
    setSubTab('mains');
  }, [mainsLaunchRequest]);

  // Quiz timer
  useEffect(() => {
    if (questions.length === 0 || submitted || !settings.showExamTimer) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [questions.length, submitted, settings.showExamTimer]);

  function startDailyQuiz() {
    const generated = generateUpscQuiz(
      articles,
      questionCount,
      gsFilter,
      difficulty,
      includePyqMix
    );
    if (generated.length === 0) return;
    setSessionTitle(`Daily MCQs · ${gsFilter} (${difficulty})`);
    setSessionMode('daily');
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setElapsedSec(0);
  }

  function startPyqSession() {
    const generated = generatePyqQuiz(gsFilter, difficulty);
    if (generated.length === 0) return;
    setSessionTitle(`PYQ-Linked Drill · ${gsFilter} (${difficulty})`);
    setSessionMode('pyq');
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setElapsedSec(0);
  }

  async function finishQuiz() {
    const nowIso = new Date().toISOString();
    let correctCount = 0;
    const records: QuestionAttemptRecord[] = [];

    for (const q of questions) {
      const picked = answers[q.id];
      if (picked === undefined) continue;
      const isRight = picked === q.correctIndex;
      if (isRight) correctCount += 1;
      records.push({
        id: `rec-${Date.now()}-${q.id}`,
        questionId: q.id,
        question: q,
        topicKey: q.topicKey,
        topicLabel: q.topicLabel,
        gsPaper: q.gsPaper,
        difficulty: q.difficulty,
        selectedIndex: picked,
        correctIndex: q.correctIndex,
        isCorrect: isRight,
        attemptedAt: nowIso,
      });
    }

    setSubmitted(true);
    await onRecordQuizComplete(
      {
        id: `attempt-${Date.now()}`,
        completedAt: nowIso,
        total: questions.length,
        correct: correctCount,
        gsFilter,
        mode: sessionMode,
        difficulty,
        durationSec: elapsedSec,
      },
      records
    );
  }

  function renderOptionExplanations(q: QuizQuestion, pickedIndex?: number) {
    return (
      <View style={styles.optExpBox}>
        <Text style={styles.optExpHeader}>EXPLANATION FOR EVERY OPTION</Text>
        {q.options.map((opt, idx) => {
          const isCorrect = idx === q.correctIndex;
          const isPicked = idx === pickedIndex;
          const exp =
            q.optionExplanations?.[idx] ??
            (isCorrect
              ? 'Correct answer matching the official concept.'
              : 'Incorrect option based on UPSC syllabus concept.');
          return (
            <View
              key={idx}
              style={[
                styles.optExpRow,
                isCorrect && styles.optExpCorrect,
                isPicked && !isCorrect && styles.optExpWrong,
              ]}
            >
              <Text
                style={[
                  styles.optExpLetter,
                  isCorrect && { color: COLORS.accentText },
                  isPicked && !isCorrect && { color: COLORS.redText },
                ]}
              >
                {String.fromCharCode(65 + idx)}
                {isCorrect ? ' ✓' : isPicked ? ' ✕' : ''}
              </Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.optExpOptTitle}>{opt}</Text>
                <Text style={styles.optExpText}>{exp}</Text>
              </View>
            </View>
          );
        })}

        {q.staticRefs && q.staticRefs.length > 0 ? (
          <Text style={styles.staticLinkLine}>
            <Text style={{ fontWeight: '700' }}>Static Link: </Text>
            {q.staticRefs.join(' · ')}
          </Text>
        ) : null}

        {q.sourceRefs && q.sourceRefs.length > 0 ? (
          <View style={styles.sourcePills}>
            {q.sourceRefs.slice(0, 3).map((ref, idx) => (
              <Pressable
                key={idx}
                onPress={() => void Linking.openURL(ref.url)}
                style={styles.sourceChip}
              >
                <Text style={styles.sourceChipText}>{ref.label} ↗</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  // --- ACTIVE QUIZ RUNNER ---
  if (questions.length > 0 && !submitted) {
    const currentQ = questions[currentIndex];
    const selectedOpt = answers[currentQ.id];
    const isBookmarked = bookmarkedQuestionIds.has(currentQ.id);
    const answeredCount = Object.keys(answers).length;
    const showInstant = settings.instantExplanation && selectedOpt !== undefined;

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.runnerTopBar}>
          <Pressable onPress={() => setQuestions([])} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Exit Test</Text>
          </Pressable>
          <Text style={styles.runnerTitle} numberOfLines={1}>
            {sessionTitle}
          </Text>
          {settings.showExamTimer ? (
            <View style={styles.timerPill}>
              <Text style={styles.timerText}>{formatDuration(elapsedSec)}</Text>
            </View>
          ) : null}
        </View>

        {/* Navigator dots */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navDots}
        >
          {questions.map((q, idx) => {
            const done = answers[q.id] !== undefined;
            const active = idx === currentIndex;
            return (
              <Pressable
                key={q.id}
                onPress={() => setCurrentIndex(idx)}
                style={[
                  styles.navDot,
                  done && styles.navDotDone,
                  active && styles.navDotActive,
                ]}
              >
                <Text
                  style={[
                    styles.navDotText,
                    (done || active) && { color: '#FFFFFF' },
                  ]}
                >
                  {idx + 1}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.questionCard}>
          <View style={styles.qHeader}>
            <View style={styles.badgeRow}>
              <GsBadge paper={currentQ.gsPaper} />
              <DifficultyBadge level={currentQ.difficulty} />
              {currentQ.isPyqLinked ? <PyqBadge /> : null}
              {currentQ.revisionOrigin ? (
                <View style={styles.originBadge}>
                  <Text style={styles.originText}>
                    {ORIGIN_LABEL[currentQ.revisionOrigin]}
                  </Text>
                </View>
              ) : null}
            </View>

              <EngageButton
              label={isBookmarked ? 'Saved' : 'Bookmark'}
              icon={isBookmarked ? '★' : '☆'}
              variant={isBookmarked ? 'amber' : 'outline'}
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
              const chosen = selectedOpt === oIdx;
              const isRight = oIdx === currentQ.correctIndex;
              const lockStyle =
                showInstant && isRight
                  ? styles.optionRight
                  : showInstant && chosen && !isRight
                    ? styles.optionWrong
                    : chosen
                      ? styles.optionSelected
                      : null;

              const darkText = chosen || (showInstant && isRight);

              return (
                <Pressable
                  key={oIdx}
                  onPress={() => {
                    if (showInstant) return;
                    setAnswers((prev) => ({ ...prev, [currentQ.id]: oIdx }));
                  }}
                  style={({ pressed }) => [
                    styles.optionBtn,
                    lockStyle,
                    { transform: [{ scale: pressed && !showInstant ? 0.985 : 1 }] },
                  ]}
                >
                  <View
                    style={[
                      styles.optionLetterPill,
                      darkText && { backgroundColor: 'rgba(255,255,255,0.22)', borderColor: 'rgba(255,255,255,0.35)' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLetter,
                        darkText && { color: '#FFFFFF' },
                      ]}
                    >
                      {String.fromCharCode(65 + oIdx)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.optionText,
                      darkText && { color: '#FFFFFF' },
                    ]}
                  >
                    {opt}
                  </Text>
                </Pressable>
          );
            })}
        </View>

        {showInstant ? renderOptionExplanations(currentQ, selectedOpt) : null}

        <View style={styles.navRow}>
            <EngageButton
              label="Previous"
            icon="←"
            variant="outline"
            disabled={currentIndex === 0}
            onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            />

          {currentIndex < questions.length - 1 ? (
              <EngageButton
                label="Next Question →"
              variant="indigo"
              onPress={() => setCurrentIndex((i) => i + 1)}
            />
            ) : (
              <EngageButton
                label={`Submit Quiz (${answeredCount}/${questions.length})`}
                icon="✓"
                variant="emerald"
                onPress={() => void finishQuiz()}
              />
          )}
        </View>
      </View>
      </ScrollView >
    );
  }

  // --- POST-QUIZ REVIEW ---
  if (questions.length > 0 && submitted) {
    const score = questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const pct = Math.round((score / questions.length) * 100);
    const unanswered = questions.length - Object.keys(answers).length;

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreEyebrow}>{sessionTitle.toUpperCase()} · COMPLETE</Text>
          <Text style={styles.scoreValue}>
            {score} / {questions.length} ({pct}%)
          </Text>
          <Text style={styles.scoreMsg}>
            Time: {formatDuration(elapsedSec)} · Unanswered: {unanswered}. Every wrong answer has been queued in Pillar 3 (Improve) for weak-topic analysis and spaced revision!
          </Text>
          <View style={styles.scoreActions}>
              <EngageButton
              label="Back to Practice"
              variant="ghostLight"
              onPress={() => setQuestions([])}
            />
            <EngageButton
              label="Retake This Set"
              icon="↻"
              variant="emerald"
              onPress={() => {
                setAnswers({});
                setSubmitted(false);
                setCurrentIndex(0);
                setElapsedSec(0);
              }}
            />
          </View>
        </View>

        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const isRight = picked === q.correctIndex;
          const isSaved = bookmarkedQuestionIds.has(q.id);
          return (
            <View key={q.id} style={styles.reviewCard}>
              <View style={styles.reviewTop}>
                <View style={styles.badgeRow}>
                  <Text style={styles.qIndex}>Q{idx + 1}</Text>
                  <GsBadge paper={q.gsPaper} />
                  <DifficultyBadge level={q.difficulty} />
                  {q.isPyqLinked ? <PyqBadge /> : null}
                </View>
                <View style={styles.badgeRow}>
                  <Pressable
                    onPress={() => onToggleBookmarkQuestion(q)}
                    style={styles.smallBmBtn}
                  >
                    <Text style={styles.smallBmText}>
                      {isSaved ? '★ Saved' : '☆ Save'}
                    </Text>
                  </Pressable>
                  <Text
                    style={[
                      styles.resultTag,
                      picked === undefined
                        ? styles.skipTag
                        : isRight
                          ? styles.rightTag
                          : styles.wrongTag,
                    ]}
                  >
                    {picked === undefined
                      ? 'Skipped'
                      : isRight
                        ? '✓ Correct'
                        : '✕ Incorrect'}
                  </Text>
                </View>
              </View>

              <Text style={styles.qPrompt}>{q.prompt}</Text>
              {q.statements?.map((s, sIdx) => (
                <Text key={sIdx} style={styles.stmtText}>
                  {sIdx + 1}. {s}
                </Text>
              ))}

              {renderOptionExplanations(q, picked)}
            </View>
          );
        })}
      </ScrollView>
    );
  }

  // --- PRACTICE HUB ---
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Text style={styles.heroEyebrow}>PILLAR 2 · PRACTICE</Text>
        <Text style={styles.heroTitle}>Daily MCQs, PYQ Links &amp; Mains Writing</Text>
        <Text style={styles.heroSub}>
          Sharpen exam temperament with difficulty-tiered questions, explanations for every single option, and timed Mains answer-writing blueprints.
        </Text>
      </View>

      <SegmentedTabs
        items={[
          { id: 'daily', label: 'Daily MCQs', icon: '⚡' },
          { id: 'pyq', label: 'PYQ-Linked', icon: '🏛', badge: PYQ_LINKED_BANK.length },
          { id: 'mains', label: 'Mains Writing', icon: '✍' },
        ]}
        activeId={subTab}
        accentColor={PILLAR_THEMES.practice.color}
        onSelect={setSubTab}
      />

      {subTab === 'daily' && (
        <View style={styles.setupCard}>
          <Text style={styles.setupHeading}>Build Your Daily Practice Test</Text>

          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>GS Paper Focus</Text>
            <View style={styles.chipsWrap}>
              {PAPER_FILTERS.map((p) => (
                  <FilterChip
                  key={p}
                  label={p === 'All' ? 'All Papers' : p}
                  active={gsFilter === p}
                  dotColor={p === 'All' ? undefined : GS_BADGE_STYLES[p].bar}
                  accentColor={
                    p === 'All' ? PILLAR_THEMES.practice.color : GS_BADGE_STYLES[p].bar
                  }
                  onPress={() => setGsFilter(p)}
                />
              ))}
            </View>
          </View>

          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>Difficulty Level</Text>
            <View style={styles.chipsWrap}>
              {DIFFICULTY_FILTERS.map((d) => (
                  <FilterChip
                  key={d}
                  label={
                      d === 'Mixed'
                        ? 'Mixed (Easy → Hard)'
                        : d === 'Hard'
                          ? 'Hard (How many...)'
                        : d
                  }
              active={difficulty === d}
              dotColor={d === 'Mixed' ? '#6366F1' : DIFFICULTY_STYLES[d].dot}
              accentColor={
                d === 'Mixed'
                  ? PILLAR_THEMES.practice.color
                  : d === 'Easy'
                    ? COLORS.accent
                    : d === 'Moderate'
                      ? COLORS.amber
                      : COLORS.red
              }
              onPress={() => setDifficulty(d)}
                />
              ))}
            </View>
          </View>

          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>Question Count &amp; PYQ Blend</Text>
            <View style={styles.chipsWrap}>
              {([5, 10, 15] as const).map((cnt) => (
                  <FilterChip
                  key={cnt}
                  label={`${cnt} Qs`}
                  active={questionCount === cnt}
                  accentColor={COLORS.primary}
                  onPress={() => setQuestionCount(cnt)}
                />
              ))}
                <FilterChip
                label={includePyqMix ? 'Blend PYQ-Linked' : 'Current Affairs Only'}
                icon={includePyqMix ? '✓' : '📰'}
                active={includePyqMix}
                accentColor={COLORS.accent}
                onPress={() => setIncludePyqMix((v) => !v)}
              />
            </View>
          </View>

          <View style={styles.infoNote}>
            <Text style={styles.infoNoteText}>
              Every question includes individual explanations for options A, B, C, and D, static source linkage, and one-tap bookmarking for Pillar 3 revision.
            </Text>
          </View>

          <EngageButton
            label="Start Daily MCQ Session →"
            icon="🚀"
            variant="indigo"
            size="lg"
            fullWidth
            onPress={startDailyQuiz}
          />
        </View>
      )}

      {subTab === 'pyq' && (
        <View style={styles.stack}>
          <View style={styles.pyqFilterCard}>
            <View style={styles.chipsWrap}>
              {PAPER_FILTERS.map((p) => (
                  <FilterChip
                  key={p}
                  label={p === 'All' ? 'All Papers' : p}
                  active={gsFilter === p}
                  dotColor={p === 'All' ? undefined : GS_BADGE_STYLES[p].bar}
                  accentColor={
                    p === 'All' ? PILLAR_THEMES.practice.color : GS_BADGE_STYLES[p].bar
                  }
                  onPress={() => setGsFilter(p)}
                />
              ))}
            </View>
            <View style={styles.chipsWrap}>
              {DIFFICULTY_FILTERS.map((d) => (
                  <FilterChip
                  key={d}
                  label={d}
                  active={difficulty === d}
                  dotColor={d === 'Mixed' ? '#6366F1' : DIFFICULTY_STYLES[d].dot}
                  accentColor={
                    d === 'Mixed'
                      ? PILLAR_THEMES.practice.color
                      : d === 'Easy'
                        ? COLORS.accent
                        : d === 'Moderate'
                          ? COLORS.amber
                          : COLORS.red
                  }
                  onPress={() => setDifficulty(d)}
                />
              ))}
            </View>
              <EngageButton
              label={`Attempt ${previewPyqList.length} PYQ-Linked Questions →`}
              icon="🏛"
              variant="indigo"
              size="lg"
              fullWidth
              disabled={previewPyqList.length === 0}
              onPress={startPyqSession}
            />
          </View>

          {previewPyqList.map((q) => {
            const expanded = expandedPyqId === q.id;
            const saved = bookmarkedQuestionIds.has(q.id);
            return (
              <View key={q.id} style={styles.reviewCard}>
                <View style={styles.qHeader}>
                  <View style={styles.badgeRow}>
                    <GsBadge paper={q.gsPaper} />
                    <DifficultyBadge level={q.difficulty} />
                    <PyqBadge label={q.topicLabel} />
                  </View>
                  <Pressable
                    onPress={() => onToggleBookmarkQuestion(q)}
                    style={styles.smallBmBtn}
                  >
                    <Text style={styles.smallBmText}>
                      {saved ? '★ Saved' : '☆ Save'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.pyqCaption}>{q.pyqRef}</Text>
                <Text style={styles.qPrompt}>{q.prompt}</Text>
                {q.statements?.map((st, idx) => (
                  <Text key={idx} style={styles.stmtText}>
                    {idx + 1}. {st}
                  </Text>
                ))}
                  <EngageButton
                  label={
                    expanded
                      ? 'Hide Answer & Option Explanations'
                      : 'Peek Answer & All 4 Option Explanations'
                  }
                  icon={expanded ? '▴' : '💡'}
                  variant={expanded ? 'outline' : 'softIndigo'}
                  size="sm"
                  onPress={() => setExpandedPyqId(expanded ? null : q.id)}
                style={{ alignSelf: 'flex-start' }}
                />
                {expanded ? renderOptionExplanations(q) : null}
              </View>
            );
          })}
        </View>
      )}

      {subTab === 'mains' && (
        <MainsPracticePanel
          articles={articles}
          mainsAttempts={mainsAttempts}
          mainsDrafts={mainsDrafts}
          proxyUrl={proxyUrl}
          launchRequest={mainsLaunchRequest}
          onClearLaunch={onClearMainsLaunch}
          onSaveDraft={onSaveMainsDraft}
          onSubmitAttempt={onSubmitMainsAttempt}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 960, width: '100%', alignSelf: 'center' },
  heroCard: {
    backgroundColor: '#1E1B4B',
    borderRadius: 20,
    padding: 20,
    gap: 6,
  },
  heroEyebrow: { color: '#A5B4FC', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  heroSub: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
  subTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#E2E8F0',
    padding: 4,
    borderRadius: 12,
    gap: 4,
    alignSelf: 'flex-start',
  },
  subTab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 9 },
  subTabActive: { backgroundColor: '#FFFFFF' },
  subTabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  subTabTextActive: { color: COLORS.ink, fontWeight: '800' },
  setupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 16,
  },
  setupHeading: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  optionGroup: { gap: 8 },
  optionLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipIndigo: { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo },
  chipAccent: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  chipTextActive: { color: '#FFFFFF' },
  infoNote: {
    backgroundColor: COLORS.indigoSoft,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
    borderRadius: 12,
    padding: 12,
  },
  infoNoteText: { fontSize: 12.5, color: COLORS.indigoText, lineHeight: 18 },
  startBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  startBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  stack: { gap: 12 },
  pyqFilterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
  },
  runnerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  runnerTitle: { flex: 1, fontSize: 13.5, fontWeight: '700', color: COLORS.ink },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  backBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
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
  navDots: { gap: 6, paddingVertical: 2 },
  navDot: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navDotDone: { backgroundColor: COLORS.accent },
  navDotActive: { backgroundColor: COLORS.indigo, borderWidth: 2, borderColor: COLORS.primary },
  navDotText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSoft },
  questionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 14,
  },
  qHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  originBadge: {
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  originText: { fontSize: 10.5, fontWeight: '700', color: COLORS.amberText },
  bmBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  bmBtnActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  bmBtnText: { fontSize: 11.5, fontWeight: '700', color: COLORS.ink },
  pyqCaption: { fontSize: 11.5, fontWeight: '700', color: COLORS.indigoText },
  qPrompt: { fontSize: 15.5, fontWeight: '700', color: COLORS.ink, lineHeight: 23 },
  statementsBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  stmtText: { fontSize: 13.5, color: '#1E293B', lineHeight: 20 },
  stmtQuestion: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 4 },
  optionsList: { gap: 9 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  optionSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  optionRight: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  optionWrong: { backgroundColor: COLORS.red, borderColor: COLORS.red },
  optionLetterPill: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetter: { fontSize: 12.5, fontWeight: '800', color: COLORS.inkSoft },
  optionText: { flex: 1, fontSize: 13.5, color: COLORS.ink, lineHeight: 20, fontWeight: '600' },
  optExpBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  optExpHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.muted,
  },
  optExpRow: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  optExpCorrect: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  optExpWrong: {
    backgroundColor: COLORS.redSoft,
    borderColor: COLORS.redBorder,
  },
  optExpLetter: {
    width: 30,
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.muted,
  },
  optExpOptTitle: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  optExpText: { fontSize: 12, color: COLORS.inkSoft, lineHeight: 17 },
  staticLinkLine: { fontSize: 12, color: COLORS.indigoText, marginTop: 2 },
  sourcePills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  sourceChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sourceChipText: { fontSize: 11, fontWeight: '600', color: COLORS.indigoText },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingTop: 6 },
  outlineBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  primaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
  },
  finishBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.accent,
  },
  accentBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.accent,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  scoreCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 20,
    gap: 10,
  },
  scoreEyebrow: { color: '#34D399', fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  scoreValue: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  scoreMsg: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
  scoreActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  outlineLightBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  outlineLightText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  reviewTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  qIndex: { fontSize: 12.5, fontWeight: '800', color: COLORS.muted },
  smallBmBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  smallBmText: { fontSize: 11, fontWeight: '700', color: COLORS.ink },
  resultTag: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  rightTag: { backgroundColor: COLORS.accentSoft, color: COLORS.accentText },
  wrongTag: { backgroundColor: COLORS.redSoft, color: COLORS.redText },
  skipTag: { backgroundColor: '#F1F5F9', color: COLORS.muted },
  revealBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.indigoSoft,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
  },
  revealBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.indigoText },
});

