import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { GsPaper, HtArticle, QuizAttempt, QuizQuestion } from '../types';
import { generateUpscQuiz } from '../services/quizGenerator';
import { COLORS, GS_BADGE_STYLES } from '../theme';

interface QuizScreenProps {
  articles: HtArticle[];
  onRecordAttempt: (attempt: QuizAttempt) => Promise<void>;
}

const PAPER_FILTERS: ('All' | GsPaper)[] = ['All', 'GS-II', 'GS-III', 'GS-I', 'Prelims'];

export default function QuizScreen({ articles, onRecordAttempt }: QuizScreenProps) {
  const [gsFilter, setGsFilter] = useState<'All' | GsPaper>('All');
  const [questionCount, setQuestionCount] = useState<5 | 10>(5);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const availablePoolCount = useMemo(
    () =>
      articles.filter((a) => (gsFilter === 'All' ? true : a.gsPaper === gsFilter)).length,
    [articles, gsFilter]
  );

  function startNewQuiz() {
    const generated = generateUpscQuiz(articles, questionCount, gsFilter);
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
  }

  async function finishQuiz() {
    const correctCount = questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    setSubmitted(true);
    await onRecordAttempt({
      id: `attempt-${Date.now()}`,
      completedAt: new Date().toISOString(),
      total: questions.length,
      correct: correctCount,
      gsFilter,
    });
  }

  if (questions.length === 0) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.setupCard}>
          <Text style={styles.eyebrow}>PRELIMS PRACTICE ENGINE</Text>
          <Text style={styles.heading}>UPSC Current Affairs Quiz</Text>
          <Text style={styles.sub}>
            Generates Prelims-style statement ("Consider the following statements...") and factual MCQs directly from collected Hindustan Times articles.
          </Text>

          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>Select GS Paper Focus</Text>
            <View style={styles.chipsWrap}>
              {PAPER_FILTERS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setGsFilter(p)}
                  style={[styles.chip, gsFilter === p && styles.chipActive]}
                >
                  <Text style={[styles.chipText, gsFilter === p && styles.chipTextActive]}>
                    {p}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>Number of Questions</Text>
            <View style={styles.chipsWrap}>
              {([5, 10] as const).map((cnt) => (
                <Pressable
                  key={cnt}
                  onPress={() => setQuestionCount(cnt)}
                  style={[styles.chip, questionCount === cnt && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, questionCount === cnt && styles.chipTextActive]}
                  >
                    {cnt} Questions
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Text style={styles.poolHint}>
            {availablePoolCount} Hindustan Times articles available in this filter.
          </Text>

          <Pressable
            onPress={startNewQuiz}
            disabled={availablePoolCount === 0}
            style={[styles.startBtn, availablePoolCount === 0 && { opacity: 0.45 }]}
          >
            <Text style={styles.startBtnText}>Start UPSC Practice Quiz →</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  if (submitted) {
    const score = questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const pct = Math.round((score / questions.length) * 100);

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreEyebrow}>QUIZ COMPLETE</Text>
          <Text style={styles.scoreValue}>
            {score} / {questions.length} ({pct}%)
          </Text>
          <Text style={styles.scoreMsg}>
            {pct >= 70
              ? 'Strong current affairs grasp! Keep revising Mains angles.'
              : 'Review explanations below and re-read the linked HT summary bulletins.'}
          </Text>
          <View style={styles.scoreActions}>
            <Pressable onPress={() => setQuestions([])} style={styles.outlineBtn}>
              <Text style={styles.outlineBtnText}>Change Settings</Text>
            </Pressable>
            <Pressable onPress={startNewQuiz} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Retake Quiz</Text>
            </Pressable>
          </View>
        </View>

        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const isRight = picked === q.correctIndex;
          return (
            <View key={q.id} style={styles.reviewCard}>
              <View style={styles.reviewTop}>
                <Text style={styles.qIndex}>Q{idx + 1}</Text>
                <Text style={[styles.resultTag, isRight ? styles.rightTag : styles.wrongTag]}>
                  {isRight ? '✓ Correct' : '✕ Incorrect'}
                </Text>
              </View>

              <Text style={styles.qPrompt}>{q.prompt}</Text>
              {q.statements?.map((s, sIdx) => (
                <Text key={sIdx} style={styles.stmtText}>
                  {sIdx + 1}. {s}
                </Text>
              ))}

              <Text style={styles.answerLine}>
                Correct Answer:{' '}
                <Text style={{ fontWeight: '700', color: COLORS.accentText }}>
                  {q.options[q.correctIndex]}
                </Text>
              </Text>
              {!isRight && picked !== undefined && (
                <Text style={styles.yourLine}>Your choice: {q.options[picked]}</Text>
              )}

              <View style={styles.explBox}>
                <Text style={styles.explTitle}>Explanation</Text>
                <Text style={styles.explText}>{q.explanation}</Text>
                <Pressable onPress={() => void Linking.openURL(q.articleLink)}>
                  <Text style={styles.sourceLink}>Source: {q.articleTitle} ↗</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    );
  }

  const currentQ = questions[currentIndex];
  const selectedOpt = answers[currentQ.id];
  const gsStyle = GS_BADGE_STYLES[currentQ.gsPaper];
  const answeredCount = Object.keys(answers).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.questionCard}>
        <View style={styles.qHeader}>
          <Text style={styles.qProgress}>
            Question {currentIndex + 1} of {questions.length}
          </Text>
          <View
            style={[
              styles.gsBadge,
              { backgroundColor: gsStyle.bg, borderColor: gsStyle.border },
            ]}
          >
            <Text style={[styles.gsText, { color: gsStyle.text }]}>{currentQ.gsPaper}</Text>
          </View>
        </View>

        <Text style={styles.qPrompt}>{currentQ.prompt}</Text>

        {currentQ.statements ? (
          <View style={styles.statementsBox}>
            {currentQ.statements.map((st, sIdx) => (
              <Text key={sIdx} style={styles.stmtText}>
                {sIdx + 1}. {st}
              </Text>
            ))}
            <Text style={styles.stmtQuestion}>Which of the statements given above is/are correct?</Text>
          </View>
        ) : null}

        <View style={styles.optionsList}>
          {currentQ.options.map((opt, oIdx) => {
            const chosen = selectedOpt === oIdx;
            return (
              <Pressable
                key={oIdx}
                onPress={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: oIdx }))}
                style={[styles.optionBtn, chosen && styles.optionBtnSelected]}
              >
                <Text style={[styles.optionLetter, chosen && { color: '#FFFFFF' }]}>
                  {String.fromCharCode(65 + oIdx)}
                </Text>
                <Text style={[styles.optionText, chosen && { color: '#FFFFFF' }]}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.navRow}>
          <Pressable
            onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            style={[styles.outlineBtn, currentIndex === 0 && { opacity: 0.4 }]}
          >
            <Text style={styles.outlineBtnText}>← Previous</Text>
          </Pressable>

          {currentIndex < questions.length - 1 ? (
            <Pressable
              onPress={() => setCurrentIndex((i) => i + 1)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Next →</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => void finishQuiz()} style={styles.finishBtn}>
              <Text style={styles.primaryBtnText}>
                Submit Quiz ({answeredCount}/{questions.length})
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' },
  setupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 16,
  },
  eyebrow: { fontSize: 11, fontWeight: '700', color: COLORS.accent, letterSpacing: 0.8 },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.ink },
  sub: { fontSize: 13.5, color: '#475569', lineHeight: 20 },
  optionGroup: { gap: 8 },
  optionLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12.5, fontWeight: '600', color: COLORS.muted },
  chipTextActive: { color: '#FFFFFF' },
  poolHint: { fontSize: 12, color: COLORS.muted },
  startBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  startBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  questionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 16,
  },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qProgress: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted },
  gsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  gsText: { fontSize: 11, fontWeight: '700' },
  qPrompt: { fontSize: 16, fontWeight: '700', color: COLORS.ink, lineHeight: 23 },
  statementsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  stmtText: { fontSize: 13.5, color: '#1E293B', lineHeight: 20 },
  stmtQuestion: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginTop: 4 },
  optionsList: { gap: 10 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  optionBtnSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  optionLetter: {
    width: 24,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.muted,
  },
  optionText: { flex: 1, fontSize: 14, color: COLORS.ink, lineHeight: 20, fontWeight: '500' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingTop: 6 },
  outlineBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  outlineBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  primaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  finishBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.accent,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  scoreCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 20,
    gap: 10,
  },
  scoreEyebrow: { color: '#34D399', fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  scoreValue: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  scoreMsg: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
  scoreActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qIndex: { fontSize: 12.5, fontWeight: '800', color: COLORS.muted },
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
  answerLine: { fontSize: 13, color: COLORS.ink, marginTop: 4 },
  yourLine: { fontSize: 12.5, color: COLORS.redText },
  explBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    gap: 4,
    marginTop: 4,
  },
  explTitle: { fontSize: 11, fontWeight: '700', color: COLORS.muted },
  explText: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  sourceLink: { fontSize: 12, fontWeight: '700', color: COLORS.accent, marginTop: 4 },
});

