import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {
  GsPaper,
  HtArticle,
  MainsAttempt,
  MainsLaunchRequest,
  MainsQuestion,
} from '../types';
import { MAINS_PRACTICE_BANK } from '../data/mainsBank';
import { evaluateMainsAnswerWithAi } from '../services/htNews';
import { COLORS } from '../theme';
import { DifficultyBadge, GsBadge } from '../components/PillBadges';

interface MainsPracticePanelProps {
  articles: HtArticle[];
  mainsAttempts: MainsAttempt[];
  mainsDrafts: Record<string, string>;
  proxyUrl: string;
  launchRequest: MainsLaunchRequest | null;
  onClearLaunch: () => void;
  onSaveDraft: (questionId: string, text: string) => void;
  onSubmitAttempt: (attempt: MainsAttempt) => Promise<void>;
}

function buildDynamicMainsQuestion(article: HtArticle): MainsQuestion {
  return {
    id: `mains-art-${article.id}`,
    gsPaper: article.gsPaper === 'Prelims' ? 'GS-II' : article.gsPaper,
    topicKey: article.syllabusMapping.topicKey,
    topicLabel: article.syllabusMapping.section,
    marks: 10,
    wordLimit: 150,
    timeMinutes: 7,
    difficulty: article.relevance.mainsLevel === 'High' ? 'Hard' : 'Moderate',
    directive: 'Examine',
    question: `In the context of "${article.title}", examine the key institutional, policy, and constitutional implications for India. Suggest a balanced way forward.`,
    linkedArticleId: article.id,
    linkedArticleTitle: article.title,
    pyqTrend: `Linked to ${article.syllabusMapping.syllabusCode} (${article.syllabusMapping.subtopic})`,
    staticRefs: article.staticConnections.map(
      (s) => `${s.sourceBook} — ${s.chapterOrProvision}`
    ),
    sourceRefs: article.sourceRefs,
    framework: {
      intro: `Briefly summarize the core context: ${article.prelimsFact}`,
      bodyPoints: article.relevance.mainsDimensions,
      dataOrCaseLaws: article.staticConnections.map(
        (s) => `${s.subject}: ${s.conceptNote}`
      ),
      wayForward: [
        article.mainsAngle,
        'Align implementation with measurable outcomes, transparency, and stakeholder participation.',
      ],
      conclusion: `Anchor the answer in constitutional values, evidence-based governance, and sustainable long-term impact.`,
    },
    rubricChecklist: [
      'Introduced the current affairs context clearly in 2–3 lines',
      `Addressed core ${article.gsPaper} dimensions systematically`,
      'Integrated static references (Articles / Acts / Reports / Data)',
      'Proposed practical, balanced way forward',
      'Stayed crisp and structured within ~150 words',
    ],
  };
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function MainsPracticePanel({
  articles,
  mainsAttempts,
  mainsDrafts,
  proxyUrl,
  launchRequest,
  onClearLaunch,
  onSaveDraft,
  onSubmitAttempt,
}: MainsPracticePanelProps) {
  const [paperFilter, setPaperFilter] = useState<'All' | Exclude<GsPaper, 'Prelims'>>('All');
  const [dynamicQuestions, setDynamicQuestions] = useState<MainsQuestion[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [showFramework, setShowFramework] = useState(false);
  const [checkedRubric, setCheckedRubric] = useState<number[]>([]);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const allQuestions = useMemo(() => {
    const merged = [...dynamicQuestions, ...MAINS_PRACTICE_BANK];
    const seen = new Set<string>();
    return merged.filter((q) => {
      if (seen.has(q.id)) return false;
      seen.add(q.id);
      return true;
    });
  }, [dynamicQuestions]);

  const filteredQuestions = useMemo(
    () =>
      allQuestions.filter((q) =>
        paperFilter === 'All' ? true : q.gsPaper === paperFilter
      ),
    [allQuestions, paperFilter]
  );

  const activeQuestion = useMemo(
    () => allQuestions.find((q) => q.id === activeId) ?? null,
    [allQuestions, activeId]
  );

  useEffect(() => {
    if (!launchRequest) return;
    if (launchRequest.questionId) {
      openQuestion(launchRequest.questionId);
    } else if (launchRequest.article) {
      const existingByArticle = MAINS_PRACTICE_BANK.find(
        (q) => q.linkedArticleId === launchRequest.article?.id
      );
      if (existingByArticle) {
        openQuestion(existingByArticle.id);
      } else {
        const dyn = buildDynamicMainsQuestion(launchRequest.article);
        setDynamicQuestions((prev) => [dyn, ...prev.filter((d) => d.id !== dyn.id)]);
        openQuestion(dyn.id);
      }
    }
    onClearLaunch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchRequest]);

  useEffect(() => {
    if (!timerRunning || !activeQuestion) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning, activeQuestion]);

  function openQuestion(id: string) {
    setActiveId(id);
    setAnswerText(mainsDrafts[id] ?? '');
    setShowFramework(false);
    setCheckedRubric([]);
    setElapsedSec(0);
    setTimerRunning(false);
    setAiFeedback(null);
    setAiError(null);
    setSavedBanner(null);
  }

  function handleTextChange(text: string) {
    setAnswerText(text);
    if (activeQuestion) {
      onSaveDraft(activeQuestion.id, text);
    }
  }

  function toggleRubricItem(idx: number) {
    setCheckedRubric((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

  const wordCount = useMemo(() => {
    const trimmed = answerText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [answerText]);

  async function handleAiEval() {
    if (!activeQuestion || wordCount < 20 || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const fb = await evaluateMainsAnswerWithAi({
        question: activeQuestion.question,
        answerText,
        gsPaper: activeQuestion.gsPaper,
        wordLimit: activeQuestion.wordLimit,
        proxyBaseUrl: proxyUrl || undefined,
      });
      if (!fb) {
        setAiError(
          'GEMINI_API_KEY is not configured on the backend. Use the 5-point self-evaluation rubric below!'
        );
      } else {
        setAiFeedback(fb);
      }
    } catch {
      setAiError('Could not reach /api/digest backend. Self-evaluation rubric is ready below.');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveSubmission() {
    if (!activeQuestion || wordCount === 0) return;
    const rubricPct =
      activeQuestion.rubricChecklist.length > 0
        ? Math.round((checkedRubric.length / activeQuestion.rubricChecklist.length) * 100)
        : 0;
    const attempt: MainsAttempt = {
      id: `mains-att-${Date.now()}`,
      questionId: activeQuestion.id,
      questionTitle: activeQuestion.question,
      gsPaper: activeQuestion.gsPaper,
      topicKey: activeQuestion.topicKey,
      answerText,
      wordCount,
      targetWords: activeQuestion.wordLimit,
      elapsedSec,
      checkedRubric,
      selfScore: rubricPct,
      submittedAt: new Date().toISOString(),
      aiFeedback: aiFeedback ?? undefined,
    };
    await onSubmitAttempt(attempt);
    setTimerRunning(false);
    setSavedBanner(`Saved answer (${wordCount} words · Self-score ${rubricPct}%) to Improve Dashboard!`);
  }

  if (activeQuestion) {
    const targetSec = activeQuestion.timeMinutes * 60;
    const remainingSec = Math.max(0, targetSec - elapsedSec);
    const overTime = elapsedSec > targetSec;
    const wordRatio = Math.min(100, Math.round((wordCount / activeQuestion.wordLimit) * 100));
    const wordColor =
      wordCount > activeQuestion.wordLimit + 30
        ? COLORS.red
        : wordCount >= activeQuestion.wordLimit * 0.8
          ? COLORS.accent
          : COLORS.indigo;

    return (
      <View style={styles.stack}>
        <View style={styles.editorHeader}>
          <Pressable onPress={() => setActiveId(null)} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← All Mains Prompts</Text>
          </Pressable>
          <View style={styles.timerWrap}>
            <Text style={[styles.timerText, overTime && { color: COLORS.redText }]}>
              {overTime ? `+${formatClock(elapsedSec - targetSec)} over` : `${formatClock(remainingSec)} left`}
            </Text>
            <Pressable
              onPress={() => setTimerRunning((v) => !v)}
              style={[styles.timerBtn, timerRunning && { backgroundColor: COLORS.amber }]}
            >
              <Text style={styles.timerBtnText}>{timerRunning ? 'Pause' : 'Start Timer'}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.promptCard}>
          <View style={styles.badgeRow}>
            <GsBadge paper={activeQuestion.gsPaper} />
            <DifficultyBadge level={activeQuestion.difficulty} />
            <Text style={styles.marksPill}>
              {activeQuestion.marks} Marks · {activeQuestion.wordLimit} Words · {activeQuestion.timeMinutes} Min
            </Text>
          </View>
          <Text style={styles.promptText}>{activeQuestion.question}</Text>
          {activeQuestion.pyqTrend ? (
            <Text style={styles.trendText}>{activeQuestion.pyqTrend}</Text>
          ) : null}
          <View style={styles.staticLine}>
            <Text style={styles.staticLabel}>Static Hooks: </Text>
            <Text style={styles.staticVal}>{activeQuestion.staticRefs.join(' · ')}</Text>
          </View>
        </View>

        {/* Answer Composer */}
        <View style={styles.composerCard}>
          <View style={styles.wordBarRow}>
            <Text style={styles.composerTitle}>Your Structured Answer (Draft auto-saved)</Text>
            <Text style={[styles.wordCounter, { color: wordColor }]}>
              {wordCount} / {activeQuestion.wordLimit} words
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${wordRatio}%`, backgroundColor: wordColor },
              ]}
            />
          </View>
          <TextInput
            value={answerText}
            onChangeText={handleTextChange}
            multiline
            placeholder={`Introduction (2-3 lines defining core concept)...\n\nBody (use headings / numbered dimensions + Articles / Data)...\n\nWay Forward & Conclusion...`}
            placeholderTextColor="#94A3B8"
            style={styles.textarea}
            textAlignVertical="top"
          />

          <View style={styles.composerActions}>
            <Pressable
              onPress={() => setShowFramework((v) => !v)}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineBtnText}>
                {showFramework ? 'Hide Model Outline' : 'Show Model Outline'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleAiEval()}
              disabled={wordCount < 20 || aiLoading}
              style={[styles.indigoBtn, wordCount < 20 && { opacity: 0.45 }]}
            >
              {aiLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.btnWhiteText}>AI Feedback</Text>
              )}
            </Pressable>
            <Pressable
              onPress={() => void handleSaveSubmission()}
              disabled={wordCount === 0}
              style={[styles.accentBtn, wordCount === 0 && { opacity: 0.45 }]}
            >
              <Text style={styles.btnWhiteText}>Save Answer &amp; Score</Text>
            </Pressable>
          </View>

          {aiError ? <Text style={styles.warnText}>{aiError}</Text> : null}
          {aiFeedback ? (
            <View style={styles.aiBox}>
              <Text style={styles.aiTitle}>AI Mentor Evaluation</Text>
              <Text style={styles.aiText}>{aiFeedback}</Text>
            </View>
          ) : null}
          {savedBanner ? <Text style={styles.okText}>{savedBanner}</Text> : null}
        </View>

        {/* Toggleable Model Framework */}
        {showFramework && (
          <View style={styles.frameworkCard}>
            <Text style={styles.frameworkHeading}>Model Answer Blueprint</Text>
            <View style={styles.fwBlock}>
              <Text style={styles.fwLabel}>INTRODUCTION</Text>
              <Text style={styles.fwText}>{activeQuestion.framework.intro}</Text>
            </View>
            <View style={styles.fwBlock}>
              <Text style={styles.fwLabel}>CORE BODY DIMENSIONS</Text>
              {activeQuestion.framework.bodyPoints.map((p, i) => (
                <Text key={i} style={styles.fwText}>
                  ▸ {p}
                </Text>
              ))}
            </View>
            <View style={styles.fwBlock}>
              <Text style={styles.fwLabel}>DATA, REPORTS &amp; CASE LAWS</Text>
              {activeQuestion.framework.dataOrCaseLaws.map((p, i) => (
                <Text key={i} style={styles.fwText}>
                  • {p}
                </Text>
              ))}
            </View>
            <View style={styles.fwBlock}>
              <Text style={styles.fwLabel}>WAY FORWARD</Text>
              {activeQuestion.framework.wayForward.map((p, i) => (
                <Text key={i} style={styles.fwText}>
                  → {p}
                </Text>
              ))}
            </View>
            <View style={styles.fwBlock}>
              <Text style={styles.fwLabel}>CONCLUSION</Text>
              <Text style={styles.fwText}>{activeQuestion.framework.conclusion}</Text>
            </View>
            {activeQuestion.sourceRefs.length > 0 && (
              <View style={styles.refRow}>
                {activeQuestion.sourceRefs.map((r, i) => (
                  <Pressable
                    key={i}
                    onPress={() => void Linking.openURL(r.url)}
                    style={styles.refChip}
                  >
                    <Text style={styles.refChipText}>{r.label} ↗</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Self-Evaluation Rubric */}
        <View style={styles.rubricCard}>
          <View style={styles.wordBarRow}>
            <Text style={styles.frameworkHeading}>UPSC Self-Evaluation Checklist</Text>
            <Text style={styles.rubricScore}>
              {checkedRubric.length} / {activeQuestion.rubricChecklist.length} Met
            </Text>
          </View>
          {activeQuestion.rubricChecklist.map((item, idx) => {
            const checked = checkedRubric.includes(idx);
            return (
              <Pressable
                key={idx}
                onPress={() => toggleRubricItem(idx)}
                style={[styles.checkRow, checked && styles.checkRowActive]}
              >
                <Text style={[styles.checkBox, checked && styles.checkBoxActive]}>
                  {checked ? '✓' : ''}
                </Text>
                <Text style={[styles.checkText, checked && { color: COLORS.accentText }]}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {(['All', 'GS-I', 'GS-II', 'GS-III', 'GS-IV'] as const).map((p) => (
          <Pressable
            key={p}
            onPress={() => setPaperFilter(p)}
            style={[styles.chip, paperFilter === p && styles.chipActive]}
          >
            <Text style={[styles.chipText, paperFilter === p && styles.chipTextActive]}>
              {p === 'All' ? 'All Papers' : p}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {filteredQuestions.map((q) => {
        const hasDraft = Boolean(mainsDrafts[q.id]?.trim());
        const pastCount = mainsAttempts.filter((a) => a.questionId === q.id).length;
        return (
          <View key={q.id} style={styles.listCard}>
            <View style={styles.listTop}>
              <View style={styles.badgeRow}>
                <GsBadge paper={q.gsPaper} />
                <DifficultyBadge level={q.difficulty} />
                <Text style={styles.marksPill}>
                  {q.marks}M · {q.wordLimit}w · {q.timeMinutes}m
                </Text>
              </View>
              {pastCount > 0 ? (
                <Text style={styles.doneTag}>✓ Practiced {pastCount}x</Text>
              ) : hasDraft ? (
                <Text style={styles.draftTag}>Draft Saved</Text>
              ) : null}
            </View>
            <Text style={styles.listQuestion}>{q.question}</Text>
            {q.pyqTrend ? <Text style={styles.trendText}>{q.pyqTrend}</Text> : null}
            <View style={styles.listFooter}>
              <Text style={styles.topicTag}>{q.topicLabel}</Text>
              <Pressable onPress={() => openQuestion(q.id)} style={styles.writeBtn}>
                <Text style={styles.btnWhiteText}>
                  {hasDraft ? 'Resume Answer →' : 'Write Answer →'}
                </Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      {/* Quick generate from latest current affairs */}
      {articles.filter((a) => a.relevance.mainsLevel === 'High').length > 0 && (
        <View style={styles.autoCard}>
          <Text style={styles.autoTitle}>Generate a Mains Prompt from Today’s News</Text>
          <Text style={styles.autoSub}>
            Turn any High-Mains-Relevance Hindustan Times report into a timed 10-marker with structured blueprint.
          </Text>
          <View style={styles.autoList}>
            {articles
              .filter((a) => a.relevance.mainsLevel === 'High')
              .slice(0, 3)
              .map((art) => (
                <Pressable
                  key={art.id}
                  onPress={() => {
                    const dyn = buildDynamicMainsQuestion(art);
                    setDynamicQuestions((prev) => [
                      dyn,
                      ...prev.filter((d) => d.id !== dyn.id),
                    ]);
                    openQuestion(dyn.id);
                  }}
                  style={styles.autoRow}
                >
                  <Text style={styles.autoArtTitle} numberOfLines={1}>
                    • {art.title}
                  </Text>
                  <Text style={styles.autoGo}>Write →</Text>
                </Pressable>
              ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  chipsRow: { gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  chipTextActive: { color: '#FFFFFF' },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  listTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  marksPill: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  doneTag: { fontSize: 11, fontWeight: '700', color: COLORS.accentText },
  draftTag: { fontSize: 11, fontWeight: '700', color: COLORS.amberText },
  listQuestion: { fontSize: 15, fontWeight: '700', color: COLORS.ink, lineHeight: 22 },
  trendText: { fontSize: 12, color: COLORS.indigoText, fontWeight: '600' },
  listFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  topicTag: { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  writeBtn: {
    backgroundColor: COLORS.indigo,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  btnWhiteText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  autoCard: {
    backgroundColor: COLORS.indigoSoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
    padding: 16,
    gap: 8,
  },
  autoTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.indigoText },
  autoSub: { fontSize: 12.5, color: COLORS.inkSoft, lineHeight: 18 },
  autoList: { gap: 6, marginTop: 2 },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  autoArtTitle: { flex: 1, fontSize: 12.5, color: COLORS.ink, fontWeight: '600' },
  autoGo: { fontSize: 12, fontWeight: '700', color: COLORS.indigo },
  editorHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  backBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  timerWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timerText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  timerBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  timerBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  promptCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 18,
    gap: 8,
  },
  promptText: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '700', lineHeight: 24 },
  staticLine: { flexDirection: 'row', flexWrap: 'wrap' },
  staticLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '700' },
  staticVal: { color: '#CBD5E1', fontSize: 12 },
  composerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  wordBarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  composerTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink },
  wordCounter: { fontSize: 13, fontWeight: '800' },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  textarea: {
    minHeight: 220,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.ink,
    backgroundColor: '#FAFCFF',
  },
  composerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  outlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  outlineBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  indigoBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.indigo,
  },
  accentBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
  },
  warnText: {
    fontSize: 12,
    color: COLORS.amberText,
    backgroundColor: COLORS.amberSoft,
    padding: 10,
    borderRadius: 9,
  },
  okText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.accentText,
    backgroundColor: COLORS.accentSoft,
    padding: 10,
    borderRadius: 9,
  },
  aiBox: {
    backgroundColor: COLORS.indigoSoft,
    borderWidth: 1,
    borderColor: COLORS.indigoBorder,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  aiTitle: { fontSize: 12, fontWeight: '800', color: COLORS.indigoText },
  aiText: { fontSize: 13, color: COLORS.ink, lineHeight: 20 },
  frameworkCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 16,
    gap: 10,
  },
  frameworkHeading: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  fwBlock: { gap: 4 },
  fwLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, color: COLORS.indigoText },
  fwText: { fontSize: 13, color: COLORS.inkSoft, lineHeight: 19 },
  refRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  refChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  refChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.indigoText },
  rubricCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  rubricScore: { fontSize: 12.5, fontWeight: '800', color: COLORS.accentText },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  checkRowActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    textAlign: 'center',
    lineHeight: 17,
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  checkBoxActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  checkText: { flex: 1, fontSize: 13, color: COLORS.inkSoft, fontWeight: '500' },
});

