export type HtFeedSlug =
  | 'india-news'
  | 'world-news'
  | 'business'
  | 'science'
  | 'analysis'
  | 'education';

export type GsPaper = 'GS-I' | 'GS-II' | 'GS-III' | 'GS-IV' | 'Prelims';

export type DifficultyLevel = 'Easy' | 'Moderate' | 'Hard';

export type RelevanceLevel = 'High' | 'Medium' | 'Low';

export type AppPillar = 'understand' | 'practice' | 'improve';

export type UnderstandSubTab = 'affairs' | 'syllabus' | 'bulletins';

export type PracticeSubTab = 'daily' | 'pyq' | 'mains';

export type ImproveSubTab = 'dashboard' | 'weak' | 'reminders' | 'bookmarks';

export interface SyllabusMapping {
  topicKey: string;
  paper: GsPaper;
  section: string;
  subtopic: string;
  syllabusCode: string;
}

export interface StaticConnection {
  subject: string;
  sourceBook: string;
  chapterOrProvision: string;
  conceptNote: string;
}

export interface SourceReference {
  label: string;
  type: 'news' | 'official' | 'legislature' | 'judiciary' | 'institution';
  url: string;
}

export interface RelevanceProfile {
  prelimsLevel: RelevanceLevel;
  prelimsScore: number; // 0-100
  prelimsFocus: string;
  mainsLevel: RelevanceLevel;
  mainsScore: number; // 0-100
  mainsDimensions: string[];
}

export interface HtArticle {
  id: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  publishedTs: number;
  feedSlug: HtFeedSlug;
  feedLabel: string;
  imageUrl?: string;
  gsPaper: GsPaper;
  upscScore: number; // 0-100 relevance score for UPSC CSE
  isUpscRelevant: boolean;
  keywords: string[];
  bulletins: string[];
  prelimsFact: string;
  mainsAngle: string;
  syllabusMapping: SyllabusMapping;
  staticConnections: StaticConnection[];
  relevance: RelevanceProfile;
  sourceRefs: SourceReference[];
  aiEnhanced?: boolean;
}

export interface QuizQuestion {
  id: string;
  articleId?: string;
  articleTitle: string;
  articleLink: string;
  gsPaper: GsPaper;
  topicKey: string;
  topicLabel: string;
  difficulty: DifficultyLevel;
  questionType: 'statement' | 'how-many' | 'direct' | 'context' | 'pyq';
  isPyqLinked?: boolean;
  pyqRef?: string;
  prompt: string;
  statements?: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
  optionExplanations: string[]; // one explanation per option A..D
  staticRefs?: string[];
  sourceRefs?: SourceReference[];
  sourceDate: string;
  revisionOrigin?: 'mistake' | 'weak-topic' | 'reminder' | 'bookmark';
}

export interface QuizAttempt {
  id: string;
  completedAt: string;
  total: number;
  correct: number;
  gsFilter: GsPaper | 'All';
  mode?: 'daily' | 'pyq' | 'revision' | 'topic' | 'bookmarks';
  difficulty?: DifficultyLevel | 'Mixed';
  durationSec?: number;
}

export interface QuestionAttemptRecord {
  id: string;
  questionId: string;
  question: QuizQuestion;
  topicKey: string;
  topicLabel: string;
  gsPaper: GsPaper;
  difficulty: DifficultyLevel;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  attemptedAt: string;
}

export interface BookmarkedQuestion {
  question: QuizQuestion;
  savedAt: string;
  note: string;
}

export type ReminderTargetType = 'topic' | 'article' | 'question';

export interface RevisionReminder {
  id: string;
  targetType: ReminderTargetType;
  targetId: string;
  title: string;
  topicKey: string;
  gsPaper: GsPaper;
  reason: string;
  intervalDays: number; // 1 -> 3 -> 7 -> 14 -> 30
  repetitions: number;
  dueAt: string;
  lastReviewedAt?: string;
  completed?: boolean;
}

export interface MainsQuestion {
  id: string;
  gsPaper: Exclude<GsPaper, 'Prelims'>;
  topicKey: string;
  topicLabel: string;
  marks: 10 | 15;
  wordLimit: 150 | 250;
  timeMinutes: 7 | 11;
  difficulty: DifficultyLevel;
  directive: string;
  question: string;
  linkedArticleId?: string;
  linkedArticleTitle?: string;
  pyqTrend?: string;
  staticRefs: string[];
  sourceRefs: SourceReference[];
  framework: {
    intro: string;
    bodyPoints: string[];
    dataOrCaseLaws: string[];
    wayForward: string[];
    conclusion: string;
  };
  rubricChecklist: string[];
}

export interface MainsAttempt {
  id: string;
  questionId: string;
  questionTitle: string;
  gsPaper: Exclude<GsPaper, 'Prelims'>;
  topicKey: string;
  answerText: string;
  wordCount: number;
  targetWords: number;
  elapsedSec: number;
  checkedRubric: number[];
  selfScore: number; // 0-100
  submittedAt: string;
  aiFeedback?: string;
}

export interface StudySettings {
  dailyMcqGoal: number;
  dailyReminderTime: string; // e.g. "07:30"
  instantExplanation: boolean;
  showExamTimer: boolean;
}

export interface QuizLaunchRequest {
  id: string;
  mode: 'daily' | 'pyq' | 'revision' | 'topic' | 'bookmarks';
  title: string;
  subtitle?: string;
  questions: QuizQuestion[];
  gsFilter?: GsPaper | 'All';
  difficulty?: DifficultyLevel | 'Mixed';
}

export interface MainsLaunchRequest {
  id: string;
  questionId?: string;
  article?: HtArticle;
}

export type RevisionTestPreset = 'smart' | 'mistakes' | 'weak' | 'bookmarked';

export interface AspirantProfile {
  playerId: string;
  name: string;
  state: string;
}

export interface DailyQuizResult {
  dateKey: string; // today's quiz date YYYY-MM-DD
  sourceDateLabel: string; // previous day's label e.g. "25 Dec 2026"
  score: number;
  total: number;
  accuracy: number;
  durationSec: number;
  completedAt: string;
  answers: Record<string, number>;
  questions: QuizQuestion[];
}

export interface LeaderboardEntry {
  playerId: string;
  name: string;
  state: string;
  score: number;
  total: number;
  accuracy: number;
  durationSec: number;
  streak: number;
  rank: number;
  isCurrentUser?: boolean;
  isBenchmark?: boolean;
}
