import type {
  DifficultyLevel,
  GsPaper,
  MainsAttempt,
  QuestionAttemptRecord,
  QuizAttempt,
  RevisionReminder,
} from '../types';
import { getTopicBlueprint } from '../data/syllabusKnowledge';

export interface TopicMastery {
  topicKey: string;
  topicLabel: string;
  gsPaper: GsPaper;
  syllabusCode: string;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number;
  status: 'Needs Focus' | 'Developing' | 'Strong';
  recommendedStatic: string;
}

export interface PaperStat {
  paper: GsPaper;
  attempted: number;
  correct: number;
  accuracy: number;
}

export interface DifficultyStat {
  difficulty: DifficultyLevel;
  attempted: number;
  correct: number;
  accuracy: number;
}

export interface PerformanceAnalytics {
  totalQuestions: number;
  totalCorrect: number;
  overallAccuracy: number;
  todayQuestions: number;
  streakDays: number;
  unresolvedMistakes: number;
  dueRemindersCount: number;
  overdueRemindersCount: number;
  mainsCount: number;
  avgMainsSelfScore: number;
  byPaper: PaperStat[];
  byDifficulty: DifficultyStat[];
  topicMastery: TopicMastery[];
  weakTopics: TopicMastery[];
}

const PAPERS: GsPaper[] = ['GS-I', 'GS-II', 'GS-III', 'GS-IV', 'Prelims'];
const DIFFICULTIES: DifficultyLevel[] = ['Easy', 'Moderate', 'Hard'];

function dayKey(isoOrTs: string | number): string {
  const d = new Date(isoOrTs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function computeStudyStreak(
  questionRecords: QuestionAttemptRecord[],
  quizAttempts: QuizAttempt[],
  mainsAttempts: MainsAttempt[]
): number {
  const activeDays = new Set<string>();
  questionRecords.forEach((r) => activeDays.add(dayKey(r.attemptedAt)));
  quizAttempts.forEach((a) => activeDays.add(dayKey(a.completedAt)));
  mainsAttempts.forEach((m) => activeDays.add(dayKey(m.submittedAt)));

  if (activeDays.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  if (!activeDays.has(dayKey(cursor.getTime()))) {
    // Allow streak to continue if user studied yesterday
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDays.has(dayKey(cursor.getTime()))) return 0;
  }

  while (activeDays.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computePerformanceAnalytics(params: {
  questionRecords: QuestionAttemptRecord[];
  quizAttempts: QuizAttempt[];
  mainsAttempts: MainsAttempt[];
  reminders: RevisionReminder[];
}): PerformanceAnalytics {
  const { questionRecords, quizAttempts, mainsAttempts, reminders } = params;

  const totalQuestions = questionRecords.length;
  const totalCorrect = questionRecords.filter((r) => r.isCorrect).length;
  const overallAccuracy =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  const today = dayKey(Date.now());
  const todayQuestions = questionRecords.filter(
    (r) => dayKey(r.attemptedAt) === today
  ).length;

  const latestByQ = new Map<string, QuestionAttemptRecord>();
  for (const rec of questionRecords) {
    if (!latestByQ.has(rec.questionId)) {
      latestByQ.set(rec.questionId, rec);
    }
  }
  const unresolvedMistakes = Array.from(latestByQ.values()).filter(
    (r) => !r.isCorrect
  ).length;

  const byPaper: PaperStat[] = PAPERS.map((paper) => {
    const subset = questionRecords.filter((r) => r.gsPaper === paper);
    const correct = subset.filter((r) => r.isCorrect).length;
    return {
      paper,
      attempted: subset.length,
      correct,
      accuracy: subset.length > 0 ? Math.round((correct / subset.length) * 100) : 0,
    };
  });

  const byDifficulty: DifficultyStat[] = DIFFICULTIES.map((difficulty) => {
    const subset = questionRecords.filter((r) => r.difficulty === difficulty);
    const correct = subset.filter((r) => r.isCorrect).length;
    return {
      difficulty,
      attempted: subset.length,
      correct,
      accuracy: subset.length > 0 ? Math.round((correct / subset.length) * 100) : 0,
    };
  });

  const topicMap = new Map<string, { label: string; paper: GsPaper; total: number; correct: number }>();
  for (const rec of questionRecords) {
    const existing = topicMap.get(rec.topicKey);
    if (existing) {
      existing.total += 1;
      existing.correct += rec.isCorrect ? 1 : 0;
    } else {
      topicMap.set(rec.topicKey, {
        label: rec.topicLabel,
        paper: rec.gsPaper,
        total: 1,
        correct: rec.isCorrect ? 1 : 0,
      });
    }
  }

  const topicMastery: TopicMastery[] = Array.from(topicMap.entries())
    .map(([topicKey, stats]) => {
      const wrong = stats.total - stats.correct;
      const accuracy = Math.round((stats.correct / stats.total) * 100);
      const bp = getTopicBlueprint(topicKey, stats.paper);
      const status: TopicMastery['status'] =
        accuracy < 55 || wrong >= 2 && accuracy < 70
          ? 'Needs Focus'
          : accuracy < 75
            ? 'Developing'
            : 'Strong';
      return {
        topicKey,
        topicLabel: stats.label,
        gsPaper: stats.paper,
        syllabusCode: bp.syllabusCode,
        attempted: stats.total,
        correct: stats.correct,
        wrong,
        accuracy,
        status,
        recommendedStatic: `${bp.staticConnections[0]?.sourceBook ?? 'NCERT'} — ${bp.staticConnections[0]?.chapterOrProvision ?? bp.subtopic}`,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong);

  const weakTopics = topicMastery.filter(
    (t) => t.status === 'Needs Focus' || t.status === 'Developing'
  );

  const now = Date.now();
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const activeReminders = reminders.filter((r) => !r.completed);
  const overdueRemindersCount = activeReminders.filter(
    (r) => Date.parse(r.dueAt) < startOfToday.getTime()
  ).length;
  const dueRemindersCount = activeReminders.filter(
    (r) => Date.parse(r.dueAt) <= Math.max(now, endOfToday.getTime())
  ).length;

  const avgMainsSelfScore =
    mainsAttempts.length > 0
      ? Math.round(
          mainsAttempts.reduce((s, m) => s + m.selfScore, 0) / mainsAttempts.length
        )
      : 0;

  return {
    totalQuestions,
    totalCorrect,
    overallAccuracy,
    todayQuestions,
    streakDays: computeStudyStreak(questionRecords, quizAttempts, mainsAttempts),
    unresolvedMistakes,
    dueRemindersCount,
    overdueRemindersCount,
    mainsCount: mainsAttempts.length,
    avgMainsSelfScore,
    byPaper,
    byDifficulty,
    topicMastery,
    weakTopics,
  };
}

const SPACED_INTERVALS = [1, 3, 7, 14, 30];

export function nextSpacedInterval(currentRepetitions: number): {
  intervalDays: number;
  repetitions: number;
  dueAt: string;
  completed: boolean;
} {
  const nextRep = currentRepetitions + 1;
  if (nextRep >= SPACED_INTERVALS.length) {
    return {
      intervalDays: 30,
      repetitions: nextRep,
      dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      completed: true,
    };
  }
  const intervalDays = SPACED_INTERVALS[nextRep];
  return {
    intervalDays,
    repetitions: nextRep,
    dueAt: new Date(Date.now() + intervalDays * 24 * 60 * 60 * 1000).toISOString(),
    completed: false,
  };
}

