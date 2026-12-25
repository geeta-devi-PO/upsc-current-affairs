import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { HtArticle, HtFeedSlug } from '../types';
import { HT_FEEDS } from '../services/htNews';
import { COLORS, GS_BADGE_STYLES } from '../theme';

interface FeedScreenProps {
  articles: HtArticle[];
  loading: boolean;
  isDemoData: boolean;
  statusMessage: string | null;
  bookmarkIds: Set<string>;
  onRefresh: () => void;
  onSelectArticle: (article: HtArticle) => void;
  onToggleBookmark: (article: HtArticle) => void;
}

export default function FeedScreen({
  articles,
  loading,
  isDemoData,
  statusMessage,
  bookmarkIds,
  onRefresh,
  onSelectArticle,
  onToggleBookmark,
}: FeedScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const [selectedFeed, setSelectedFeed] = useState<'all' | HtFeedSlug>('all');
  const [upscOnly, setUpscOnly] = useState(true);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (selectedFeed !== 'all' && a.feedSlug !== selectedFeed) return false;
      if (upscOnly && !a.isUpscRelevant) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.gsPaper.toLowerCase().includes(q) ||
        a.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [articles, selectedFeed, upscOnly, query]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.toolbar}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search headlines, GS-II/III, schemes, keywords..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
        <View style={styles.toolbarBtns}>
          <Pressable
            onPress={() => setUpscOnly((v) => !v)}
            style={[styles.filterToggle, upscOnly && styles.filterToggleActive]}
          >
            <Text style={[styles.filterToggleText, upscOnly && { color: '#FFFFFF' }]}>
              {upscOnly ? '✓ UPSC Relevant' : 'All HT Stories'}
            </Text>
          </Pressable>

          <Pressable
            onPress={onRefresh}
            disabled={loading}
            style={styles.refreshBtn}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.refreshText}>↻ Sync Live HT</Text>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        <Pressable
          onPress={() => setSelectedFeed('all')}
          style={[styles.chip, selectedFeed === 'all' && styles.chipActive]}
        >
          <Text style={[styles.chipText, selectedFeed === 'all' && styles.chipTextActive]}>
            All Feeds ({articles.length})
          </Text>
        </Pressable>
        {HT_FEEDS.map((f) => (
          <Pressable
            key={f.slug}
            onPress={() => setSelectedFeed(f.slug)}
            style={[styles.chip, selectedFeed === f.slug && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedFeed === f.slug && styles.chipTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {isDemoData && (
        <View style={styles.bannerAmber}>
          <Text style={styles.bannerText}>
            Showing starter UPSC samples. For live Hindustan Times RSS on Web, run{' '}
            <Text style={{ fontWeight: '700' }}>npm run api</Text> alongside{' '}
            <Text style={{ fontWeight: '700' }}>npm run web</Text> and tap &ldquo;Sync Live HT&rdquo;.
          </Text>
        </View>
      )}

      {statusMessage ? (
        <View style={styles.bannerInfo}>
          <Text style={styles.bannerInfoText}>{statusMessage}</Text>
        </View>
      ) : null}

      {filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No matching articles found</Text>
          <Text style={styles.emptySub}>
            Try switching off &ldquo;UPSC Relevant&rdquo; filter or clearing your search.
          </Text>
        </View>
      ) : (
        <View style={[styles.grid, isWide && styles.gridWide]}>
          {filtered.map((art) => {
            const gsStyle = GS_BADGE_STYLES[art.gsPaper];
            const isSaved = bookmarkIds.has(art.id);
            return (
              <Pressable
                key={art.id}
                onPress={() => onSelectArticle(art)}
                style={[styles.card, isWide && styles.cardWide]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.badges}>
                    <View
                      style={[
                        styles.gsBadge,
                        { backgroundColor: gsStyle.bg, borderColor: gsStyle.border },
                      ]}
                    >
                      <Text style={[styles.gsText, { color: gsStyle.text }]}>{art.gsPaper}</Text>
                    </View>
                    <Text style={styles.feedTag}>{art.feedLabel}</Text>
                  </View>
                  <Pressable onPress={() => onToggleBookmark(art)} style={styles.starBtn}>
                    <Text style={[styles.starText, isSaved && { color: COLORS.accent }]}>
                      {isSaved ? '★' : '☆'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.cardTitle}>{art.title}</Text>
                <Text numberOfLines={3} style={styles.cardDesc}>
                  {art.prelimsFact}
                </Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.dateText}>
                    {new Date(art.publishedTs).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    · Score {art.upscScore}
                  </Text>
                  <Text style={styles.readMore}>View Summary →</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 1120, width: '100%', alignSelf: 'center' },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  searchInput: {
    flex: 1,
    minWidth: 220,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.ink,
  },
  toolbarBtns: { flexDirection: 'row', gap: 8 },
  filterToggle: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  filterToggleActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  filterToggleText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  refreshBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  chipsRow: { gap: 8, paddingVertical: 2 },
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
  bannerAmber: {
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
  },
  bannerText: { fontSize: 12.5, color: COLORS.amberText, lineHeight: 18 },
  bannerInfo: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 10,
  },
  bannerInfoText: { fontSize: 12.5, color: COLORS.accentText, fontWeight: '500' },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 36,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  emptySub: { fontSize: 13, color: COLORS.muted, textAlign: 'center' },
  grid: { gap: 12 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  cardWide: { width: '48.8%' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gsBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  gsText: { fontSize: 11, fontWeight: '700' },
  feedTag: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  starBtn: { padding: 4 },
  starText: { fontSize: 18, color: '#94A3B8' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink, lineHeight: 22 },
  cardDesc: { fontSize: 13, color: '#475569', lineHeight: 19 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  dateText: { fontSize: 11.5, color: COLORS.muted },
  readMore: { fontSize: 12, fontWeight: '700', color: COLORS.accent },
});

