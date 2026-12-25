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
import type { HtArticle, QuizAttempt } from './src/types';
import { enhanceArticleWithAi, fetchAllHtFeeds } from './src/services/htNews';
import { getSeedArticles } from './src/data/fallbackArticles';
import {
  loadBookmarks,
  loadCachedArticles,
  loadProxyUrl,
  loadQuizAttempts,
  saveBookmarks,
  saveCachedArticles,
  saveProxyUrl,
  saveQuizAttempt,
} from './src/services/storage';
import FeedScreen from './src/screens/FeedScreen';
import BulletinScreen from './src/screens/BulletinScreen';
import QuizScreen from './src/screens/QuizScreen';
import SavedScreen from './src/screens/SavedScreen';
import ArticleModal from './src/components/ArticleModal';
import { COLORS } from './src/theme';

type AppTab = 'feed' | 'bulletin' | 'quiz' | 'saved';

const TABS: { id: AppTab; label: string }[] = [
  { id: 'feed', label: 'HT News Feed' },
  { id: 'bulletin', label: 'UPSC Bulletins' },
  { id: 'quiz', label: 'Prelims Quiz' },
  { id: 'saved', label: 'Saved & Setup' },
];

export default function App() {
  const [tab, setTab] = useState<AppTab>('feed');
  const [articles, setArticles] = useState<HtArticle[]>(() => getSeedArticles());
  const [bookmarks, setBookmarks] = useState<HtArticle[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [proxyUrl, setProxyUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [isDemoData, setIsDemoData] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<HtArticle | null>(null);

  const bookmarkIds = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks]
  );

  const syncLiveFeeds = useCallback(async (overrideProxy?: string) => {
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
          `Synced ${fetched.length} Hindustan Times stories (${upscCount} UPSC-relevant)${
            failedFeeds.length ? ` · Skipped: ${failedFeeds.join(', ')}` : ''
          }`
        );
      } else {
        setStatusMessage('No stories returned from Hindustan Times RSS. Using cached articles.');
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
  }, [proxyUrl]);

  useEffect(() => {
    (async () => {
      const [cached, savedBm, savedAttempts, savedProxy] = await Promise.all([
        loadCachedArticles(),
        loadBookmarks(),
        loadQuizAttempts(),
        loadProxyUrl(),
      ]);
      if (cached.length > 0) {
        setArticles(cached);
        setIsDemoData(false);
      }
      setBookmarks(savedBm);
      setAttempts(savedAttempts);
      setProxyUrl(savedProxy);
      void syncLiveFeeds(savedProxy || undefined);
    })();
    // Initial mount hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleBookmark(article: HtArticle) {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === article.id);
      const next = exists ? prev.filter((b) => b.id !== article.id) : [article, ...prev];
      void saveBookmarks(next);
      return next;
    });
  }

  async function handleEnhanceAi(article: HtArticle): Promise<string | null> {
    try {
      const patch = await enhanceArticleWithAi(article, proxyUrl || undefined);
      if (!patch) {
        return 'GEMINI_API_KEY is not configured on the backend — showing built-in UPSC summary.';
      }
      const updated: HtArticle = { ...article, ...patch };
      setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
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

  async function handleRecordAttempt(attempt: QuizAttempt) {
    const next = await saveQuizAttempt(attempt);
    setAttempts(next);
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <View>
            <Text style={styles.brandTitle}>UPSC Current Affairs Studio</Text>
            <Text style={styles.brandSub}>
              Hindustan Times Collector · Summary Bulletins · Prelims Quiz
            </Text>
          </View>
          <View style={styles.livePill}>
            <Text style={styles.livePillText}>
              {isDemoData ? 'Starter Mode' : `${articles.length} HT Stories`}
            </Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          {TABS.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.main}>
        {tab === 'feed' && (
          <FeedScreen
            articles={articles}
            loading={loading}
            isDemoData={isDemoData}
            statusMessage={statusMessage}
            bookmarkIds={bookmarkIds}
            onRefresh={() => void syncLiveFeeds()}
            onSelectArticle={setSelectedArticle}
            onToggleBookmark={toggleBookmark}
          />
        )}
        {tab === 'bulletin' && (
          <BulletinScreen articles={articles} onSelectArticle={setSelectedArticle} />
        )}
        {tab === 'quiz' && (
          <QuizScreen articles={articles} onRecordAttempt={handleRecordAttempt} />
        )}
        {tab === 'saved' && (
          <SavedScreen
            bookmarks={bookmarks}
            attempts={attempts}
            proxyUrl={proxyUrl}
            onSaveProxyUrl={handleSaveProxy}
            onSelectArticle={setSelectedArticle}
            onToggleBookmark={toggleBookmark}
          />
        )}
      </View>

      <ArticleModal
        article={selectedArticle}
        bookmarked={selectedArticle ? bookmarkIds.has(selectedArticle.id) : false}
        onClose={() => setSelectedArticle(null)}
        onToggleBookmark={toggleBookmark}
        onEnhanceAi={handleEnhanceAi}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F172A' },
  topBar: {
    backgroundColor: '#0F172A',
    paddingTop: Platform.OS === 'android' ? 28 : 10,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  topBarInner: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  brandTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  brandSub: { color: '#94A3B8', fontSize: 11.5, marginTop: 2 },
  livePill: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  livePillText: { color: '#6EE7B7', fontSize: 11, fontWeight: '700' },
  tabRow: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  tabBtnActive: { backgroundColor: COLORS.accent },
  tabText: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  main: { flex: 1, backgroundColor: COLORS.bg },
});
