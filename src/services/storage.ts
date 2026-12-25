import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AspirantProfile,
  BookmarkedQuestion,
  DailyQuizResult,
  HtArticle,
  MainsAttempt,
  QuestionAttemptRecord,
  QuizAttempt,
  RevisionReminder,
  StudySettings,
} from '../types';
import { hydrateArticle } from './upscAnalyzer';

const KEYS = {
  articles: 'upsc_ht_cached_articles_v1',
  bookmarks: 'upsc_ht_bookmarks_v1',
  attempts: 'upsc_ht_quiz_attempts_v1',
  proxyUrl: 'upsc_ht_proxy_url_v1',
  questionRecords: 'upsc_question_records_v1',
  bookmarkedQuestions: 'upsc_bookmarked_questions_v1',
  reminders: 'upsc_revision_reminders_v1',
  mainsAttempts: 'upsc_mains_attempts_v1',
  mainsDrafts: 'upsc_mains_drafts_v1',
  settings: 'upsc_study_settings_v1',
  aspirantProfile: 'upsc_aspirant_profile_v1',
  dailyQuizResults: 'upsc_daily_quiz_results_v1',
};

export function createDefaultProfile(): AspirantProfile {
  return {
    playerId: `asp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: 'UPSC Aspirant',
    state: 'India',
  };
}

export const DEFAULT_STUDY_SETTINGS: StudySettings = {
  dailyMcqGoal: 15,
  dailyReminderTime: '07:30',
  instantExplanation: true,
  showExamTimer: true,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadCachedArticles(): Promise<HtArticle[]> {
  const raw = await readJson<HtArticle[]>(KEYS.articles, []);
  return raw.map((item) => hydrateArticle(item));
}

export async function saveCachedArticles(articles: HtArticle[]): Promise<void> {
  await writeJson(KEYS.articles, articles.slice(0, 120));
}

export async function loadBookmarks(): Promise<HtArticle[]> {
  const raw = await readJson<HtArticle[]>(KEYS.bookmarks, []);
  return raw.map((item) => hydrateArticle(item));
}

export async function saveBookmarks(bookmarks: HtArticle[]): Promise<void> {
  await writeJson(KEYS.bookmarks, bookmarks);
}

export async function loadQuizAttempts(): Promise<QuizAttempt[]> {
  return readJson<QuizAttempt[]>(KEYS.attempts, []);
}

export async function saveQuizAttempt(attempt: QuizAttempt): Promise<QuizAttempt[]> {
  const existing = await loadQuizAttempts();
  const next = [attempt, ...existing].slice(0, 50);
  await writeJson(KEYS.attempts, next);
  return next;
}

export async function loadQuestionRecords(): Promise<QuestionAttemptRecord[]> {
  return readJson<QuestionAttemptRecord[]>(KEYS.questionRecords, []);
}

export async function saveQuestionRecords(
  records: QuestionAttemptRecord[]
): Promise<void> {
  await writeJson(KEYS.questionRecords, records.slice(0, 400));
}

export async function loadBookmarkedQuestions(): Promise<BookmarkedQuestion[]> {
  return readJson<BookmarkedQuestion[]>(KEYS.bookmarkedQuestions, []);
}

export async function saveBookmarkedQuestions(
  items: BookmarkedQuestion[]
): Promise<void> {
  await writeJson(KEYS.bookmarkedQuestions, items.slice(0, 200));
}

export async function loadReminders(): Promise<RevisionReminder[]> {
  return readJson<RevisionReminder[]>(KEYS.reminders, []);
}

export async function saveReminders(items: RevisionReminder[]): Promise<void> {
  await writeJson(KEYS.reminders, items.slice(0, 150));
}

export async function loadMainsAttempts(): Promise<MainsAttempt[]> {
  return readJson<MainsAttempt[]>(KEYS.mainsAttempts, []);
}

export async function saveMainsAttempts(items: MainsAttempt[]): Promise<void> {
  await writeJson(KEYS.mainsAttempts, items.slice(0, 100));
}

export async function loadMainsDrafts(): Promise<Record<string, string>> {
  return readJson<Record<string, string>>(KEYS.mainsDrafts, {});
}

export async function saveMainsDrafts(drafts: Record<string, string>): Promise<void> {
  await writeJson(KEYS.mainsDrafts, drafts);
}

export async function loadStudySettings(): Promise<StudySettings> {
  const saved = await readJson<Partial<StudySettings>>(KEYS.settings, {});
  return { ...DEFAULT_STUDY_SETTINGS, ...saved };
}

export async function saveStudySettings(settings: StudySettings): Promise<void> {
  await writeJson(KEYS.settings, settings);
}

export async function loadProxyUrl(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(KEYS.proxyUrl)) ?? '';
  } catch {
    return '';
  }
}

export async function saveProxyUrl(url: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.proxyUrl, url.trim());
  } catch {
    // Ignore storage errors
  }
}

export async function loadAspirantProfile(): Promise<AspirantProfile> {
  const existing = await readJson<AspirantProfile | null>(KEYS.aspirantProfile, null);
  if (existing && existing.playerId) return existing;
  const created = createDefaultProfile();
  await writeJson(KEYS.aspirantProfile, created);
  return created;
}

export async function saveAspirantProfile(profile: AspirantProfile): Promise<void> {
  await writeJson(KEYS.aspirantProfile, profile);
}

export async function loadDailyQuizResults(): Promise<Record<string, DailyQuizResult>> {
  return readJson<Record<string, DailyQuizResult>>(KEYS.dailyQuizResults, {});
}

export async function saveDailyQuizResult(
  result: DailyQuizResult
): Promise<Record<string, DailyQuizResult>> {
  const all = await loadDailyQuizResults();
  const next = { ...all, [result.dateKey]: result };
  // Keep latest 30 days
  const keys = Object.keys(next).sort().reverse().slice(0, 30);
  const trimmed: Record<string, DailyQuizResult> = {};
  for (const k of keys) trimmed[k] = next[k];
  await writeJson(KEYS.dailyQuizResults, trimmed);
  return trimmed;
}
