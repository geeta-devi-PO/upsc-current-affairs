import AsyncStorage from '@react-native-async-storage/async-storage';
import type { HtArticle, QuizAttempt } from '../types';

const KEYS = {
  articles: 'upsc_ht_cached_articles_v1',
  bookmarks: 'upsc_ht_bookmarks_v1',
  attempts: 'upsc_ht_quiz_attempts_v1',
  proxyUrl: 'upsc_ht_proxy_url_v1',
};

export async function loadCachedArticles(): Promise<HtArticle[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.articles);
    return raw ? (JSON.parse(raw) as HtArticle[]) : [];
  } catch {
    return [];
  }
}

export async function saveCachedArticles(articles: HtArticle[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.articles, JSON.stringify(articles.slice(0, 120)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadBookmarks(): Promise<HtArticle[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.bookmarks);
    return raw ? (JSON.parse(raw) as HtArticle[]) : [];
  } catch {
    return [];
  }
}

export async function saveBookmarks(bookmarks: HtArticle[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.bookmarks, JSON.stringify(bookmarks));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadQuizAttempts(): Promise<QuizAttempt[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.attempts);
    return raw ? (JSON.parse(raw) as QuizAttempt[]) : [];
  } catch {
    return [];
  }
}

export async function saveQuizAttempt(attempt: QuizAttempt): Promise<QuizAttempt[]> {
  const existing = await loadQuizAttempts();
  const next = [attempt, ...existing].slice(0, 30);
  try {
    await AsyncStorage.setItem(KEYS.attempts, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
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

