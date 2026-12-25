import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type {
  GsPaper,
  HtArticle,
  HtFeedSlug,
  UnderstandSubTab,
} from '../types';
import { HT_FEEDS } from '../services/htNews';
import { TOPIC_BLUEPRINTS } from '../data/syllabusKnowledge';
import { COLORS, GS_BADGE_STYLES } from '../theme';
import { GsBadge, RelevanceBadge } from '../components/PillBadges';

interface UnderstandScreenProps {
  articles: HtArticle[];
  loading: boolean;
  isDemoData: boolean;
  statusMessage: string | null;
  bookmarkIds: Set<string>;
  onRefresh: () => void;
  onSelectArticle: (article: HtArticle) => void;
  onToggleBookmark: (article: HtArticle) => void;
  onPracticeTopic: (topicKey: string, topicLabel: string) => void;
  onWriteMains: (article: HtArticle) => void;
}

const PAPER_FILTERS: ('All' | GsPaper)[] = ['All', 'GS-I', 'GS-II', 'GS-III', 'GS-IV'];

export default function UnderstandScreen({
  articles,
  loading,
  isDemoData,
  statusMessage,
  bookmarkIds,
  onRefresh,
  onSelectArticle,
  onToggleBookmark,
  onPracticeTopic,
  onWriteMains,
}: UnderstandScreenProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [subTab, setSubTab] = useState<UnderstandSubTab>('affairs');
  const [selectedFeed, setSelectedFeed] = useState<'all' | HtFeedSlug>('all');
  const [paperFilter, setPaperFilter] = useState<'All' | GsPaper>('All');
  const [upscOnly, setUpscOnly] = useState(true);
  const [query, setQuery] = useState('');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (selectedFeed !== 'all' && a.feedSlug !== selectedFeed) return false;
      if (paperFilter !== 'All' && a.gsPaper !== paperFilter) return false;
      if (upscOnly && !a.isUpscRelevant) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.gsPaper.toLowerCase().includes(q) ||
        a.syllabusMapping.subtopic.toLowerCase().includes(q) ||
        a.syllabusMapping.syllabusCode.toLowerCase().includes(q) ||
        a.staticConnections.some((s) =>
          `${s.subject} ${s.sourceBook} ${s.chapterOrProvision}`.toLowerCase().includes(q)
        ) ||
        a.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [articles, selectedFeed, paperFilter, upscOnly, query]);

  const topBulletins = useMemo(() => {
    return articles
      .filter((a) => a.isUpscRelevant)
      .filter((a) => (paperFilter === 'All' ? true : a.gsPaper === paperFilter))
      .sort((a, b) => b.upscScore - a.upscScore)
      .slice(0, 15);
  }, [articles, paperFilter]);

  const syllabusGroups = useMemo(() => {
    return TOPIC_BLUEPRINTS.filter((bp) =>
      paperFilter === 'All' ? true : bp.paper === paperFilter
    ).map((bp) => ({
      blueprint: bp,
      linkedArticles: articles.filter(
        (a) => a.syllabusMapping.topicKey === bp.topicKey
      ),
    }));
  }, [articles, paperFilter]);

  const highPrelimsCount = useMemo(
    () => articles.filter((a) => a.relevance.prelimsLevel === 'High').length,
    [articles]
  );
  const highMainsCount = useMemo(
    () => articles.filter((a) => a.relevance.mainsLevel === 'High').length,
    [articles]
  );

  function buildMarkdownNotes(): string {
    const header = `# UPSC Pillar 1 Daily Digest (${new Date().toLocaleDateString('en-IN')})\nSource: Hindustan Times RSS + Official Primary References\n`;
    const body = topBulletins
      .map((art, idx) => {
        const bullets = art.bulletins.map((b) => `  - ${b}`).join('\n');
        const staticLine = art.staticConnections
          .map((s) => `${s.sourceBook} (${s.chapterOrProvision})`)
          .join('; ');
        const sourcesLine = art.sourceRefs.map((s) => `[${s.label}](${s.url})`).join(' · ');
        return `\n## ${idx + 1}. [${art.gsPaper} · ${art.syllabusMapping.syllabusCode}] ${art.title}\n- Prelims: ${art.relevance.prelimsLevel} (${art.relevance.prelimsScore}%) | Mains: ${art.relevance.mainsLevel} (${art.relevance.mainsScore}%)\n- Static Links: ${staticLine}\n${bullets}\n- Sources: ${sourcesLine}`;
      })
      .join('\n');
    return `${header}${body}`;
  }

  async function handleExportNotes() {
    const md = buildMarkdownNotes();
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(md);
      setCopiedNotice('Copied full UPSC digest (syllabus + static links + sources) to clipboard!');
      setTimeout(() => setCopiedNotice(null), 3200);
      return;
    }
    await Share.share({ message: md, title: 'UPSC Pillar 1 Daily Digest' });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Pillar Hero */}
      <View style={styles.heroCard}>
        <View style={styles.heroLeft}>
          <Text style={styles.heroEyebrow}>PILLAR 1 · UNDERSTAND</Text>
          <Text style={styles.heroTitle}>Daily Current Affairs, Mapped to the Syllabus</Text>
          <Text style={styles.heroSub}>
            Every report connects to GS codes, static NCERT/standard sources, Prelims &amp; Mains relevance ratings, and verified original references.
          </Text>
        </View>
        <View style={styles.heroStats}>
          <View style={styles.statTile}>
            <Text style={styles.statNum}>{articles.filter((a) => a.isUpscRelevant).length}</Text>
            <Text style={styles.statLbl}>UPSC Stories</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statNum}>{highPrelimsCount}</Text>
            <Text style={styles.statLbl}>High Prelims</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statNum}>{highMainsCount}</Text>
            <Text style={styles.statLbl}>High Mains</Text>
          </View>
        </View>
      </View>

      {/* Sub-navigation */}
      <View style={styles.subNavRow}>
        <View style={styles.subTabs}>
          {(
            [
              { id: 'affairs', label: 'Daily Affairs' },
              { id: 'syllabus', label: 'Syllabus & Static Map' },
              { id: 'bulletins', label: 'Revision Bulletins' },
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

        <Pressable
          onPress={subTab === 'bulletins' ? () => void handleExportNotes() : onRefresh}
          disabled={loading}
          style={styles.actionBtn}
        >
          {loading && subTab !== 'bulletins' ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.actionBtnText}>
              {subTab === 'bulletins' ? 'Copy / Share Digest' : '↻ Sync Live HT'}
            </Text>
          )}
        </Pressable>
      </View>

      {/* GS Paper filter strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {PAPER_FILTERS.map((p) => (
          <Pressable
            key={p}
            onPress={() => setPaperFilter(p)}
            style={[styles.chip, paperFilter === p && styles.chipActive]}
          >
            <Text style={[styles.chipText, paperFilter === p && styles.chipTextActive]}>
              {p === 'All' ? 'All GS Papers' : p}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {isDemoData && subTab === 'affairs' ? (
        <View style={styles.bannerAmber}>
          <Text style={styles.bannerAmberText}>
            Showing starter UPSC articles with full syllabus, static &amp; primary source mapping. For live Hindustan Times RSS on Web, run{' '}
            <Text style={{ fontWeight: '800' }}>npm run api</Text> and tap &ldquo;Sync Live HT&rdquo;.
          </Text>
        </View>
      ) : null}

      {statusMessage && subTab === 'affairs' ? (
        <View style={styles.bannerInfo}>
          <Text style={styles.bannerInfoText}>{statusMessage}</Text>
        </View>
      ) : null}

      {copiedNotice ? (
        <View style={styles.bannerInfo}>
          <Text style={styles.bannerInfoText}>{copiedNotice}</Text>
        </View>
      ) : null}

      {/* SUB-VIEW 1: DAILY AFFAIRS */}
      {subTab === 'affairs' && (
        <>
          <View style={styles.toolbar}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search headlines, Laxmikanth, Art. 282, GS2-IR1, RBI..."
              placeholderTextColor="#94A3B8"
              style={styles.searchInput}
            />
            <Pressable
              onPress={() => setUpscOnly((v) => !v)}
              style={[styles.filterToggle, upscOnly && styles.filterToggleActive]}
            >
              <Text style={[styles.filterToggleText, upscOnly && { color: '#FFFFFF' }]}>
                {upscOnly ? '✓ UPSC Relevant' : 'All Stories'}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            <Pressable
              onPress={() => setSelectedFeed('all')}
              style={[styles.smallChip, selectedFeed === 'all' && styles.smallChipActive]}
            >
              <Text
                style={[
                  styles.smallChipText,
                  selectedFeed === 'all' && styles.smallChipTextActive,
                ]}
              >
                All Sections ({articles.length})
              </Text>
            </Pressable>
            {HT_FEEDS.map((f) => (
              <Pressable
                key={f.slug}
                onPress={() => setSelectedFeed(f.slug)}
                style={[
                  styles.smallChip,
                  selectedFeed === f.slug && styles.smallChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.smallChipText,
                    selectedFeed === f.slug && styles.smallChipTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {filteredArticles.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No matching current affairs items</Text>
              <Text style={styles.emptySub}>
                Clear your search or switch off the UPSC Relevant filter.
              </Text>
            </View>
          ) : (
            <View style={[styles.grid, isWide && styles.gridWide]}>
              {filteredArticles.map((art) => {
                const isSaved = bookmarkIds.has(art.id);
                const topStatic = art.staticConnections[0];
                return (
                  <View key={art.id} style={[styles.card, isWide && styles.cardWide]}>
                    <Pressable
                      onPress={() => onSelectArticle(art)}
                      style={{ gap: 9, flex: 1 }}
                    >
                      <View style={styles.cardTop}>
                        <View style={styles.badges}>
                          <GsBadge paper={art.gsPaper} />
                          <Text style={styles.codeTag}>
                            {art.syllabusMapping.syllabusCode}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => onToggleBookmark(art)}
                          style={styles.starBtn}
                        >
                          <Text style={[styles.starText, isSaved && { color: COLORS.accent }]}>
                            {isSaved ? '★' : '☆'}
                          </Text>
                        </Pressable>
                      </View>

                      <Text style={styles.cardTitle}>{art.title}</Text>
                      <Text numberOfLines={2} style={styles.cardDesc}>
                        {art.prelimsFact}
                      </Text>

                      <View style={styles.metaStrip}>
                        <RelevanceBadge
                          prefix="Prelims"
                          level={art.relevance.prelimsLevel}
                        />
                        <RelevanceBadge
                          prefix="Mains"
                          level={art.relevance.mainsLevel}
                        />
                      </View>

                      {topStatic ? (
                        <View style={styles.staticBox}>
                          <Text style={styles.staticLbl}>STATIC LINK</Text>
                          <Text style={styles.staticTxt} numberOfLines={1}>
                            {topStatic.sourceBook} · {topStatic.chapterOrProvision}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>

                    <View style={styles.cardFooter}>
                      <Text style={styles.sourcesHint}>
                        {art.sourceRefs.length} refs ·{' '}
                        {new Date(art.publishedTs).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </Text>
                      <View style={styles.footerActions}>
                        <Pressable
                          onPress={() => onWriteMains(art)}
                          style={styles.inlineLink}
                        >
                          <Text style={styles.inlineLinkIndigo}>Mains</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            onPracticeTopic(
                              art.syllabusMapping.topicKey,
                              art.syllabusMapping.section
                            )
                          }
                          style={styles.inlineLink}
                        >
                          <Text style={styles.inlineLinkAccent}>MCQs</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => onSelectArticle(art)}
                          style={styles.inlineLink}
                        >
                          <Text style={styles.inlineLinkDark}>Read →</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}

      {/* SUB-VIEW 2: SYLLABUS & STATIC MAP */}
      {subTab === 'syllabus' && (
        <View style={styles.stack}>
          {syllabusGroups.map(({ blueprint, linkedArticles }) => {
            const gsStyle = GS_BADGE_STYLES[blueprint.paper];
            return (
              <View key={blueprint.topicKey} style={styles.syllabusCard}>
                <View style={styles.sylHeader}>
                  <View style={styles.badges}>
                    <GsBadge paper={blueprint.paper} />
                    <Text style={styles.codeTag}>{blueprint.syllabusCode}</Text>
                    <Text style={styles.feedCount}>
                      {linkedArticles.length} linked{' '}
                      {linkedArticles.length === 1 ? 'story' : 'stories'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onPracticeTopic(blueprint.topicKey, blueprint.section)}
                    style={[styles.drillBtn, { backgroundColor: gsStyle.bar }]}
                  >
                    <Text style={styles.drillBtnText}>Practice Topic →</Text>
                  </Pressable>
                </View>

                <Text style={styles.sylTitle}>{blueprint.section}</Text>
                <Text style={styles.sylSub}>{blueprint.subtopic}</Text>

                <View style={styles.sylGrid}>
                  <View style={styles.sylCol}>
                    <Text style={styles.miniHeading}>STATIC TEXTBOOK LINKS</Text>
                    {blueprint.staticConnections.map((st, idx) => (
                      <Text key={idx} style={styles.sylBullet}>
                        ▸ <Text style={{ fontWeight: '700' }}>{st.sourceBook}</Text> —{' '}
                        {st.chapterOrProvision}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.sylCol}>
                    <Text style={styles.miniHeading}>RELIABLE PRIMARY SOURCES</Text>
                    <View style={styles.refPills}>
                      {blueprint.primarySources.map((src, idx) => (
                        <Pressable
                          key={idx}
                          onPress={() => void Linking.openURL(src.url)}
                          style={styles.refPill}
                        >
                          <Text style={styles.refPillText}>{src.label} ↗</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>

                {linkedArticles.length > 0 ? (
                  <View style={styles.linkedList}>
                    <Text style={styles.miniHeading}>RECENT CURRENT AFFAIRS</Text>
                    {linkedArticles.slice(0, 3).map((art) => (
                      <Pressable
                        key={art.id}
                        onPress={() => onSelectArticle(art)}
                        style={styles.linkedRow}
                      >
                        <Text style={styles.linkedTitle} numberOfLines={1}>
                          • {art.title}
                        </Text>
                        <Text style={styles.linkedScore}>{art.upscScore}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* SUB-VIEW 3: DAILY REVISION BULLETINS */}
      {subTab === 'bulletins' && (
        <View style={styles.stack}>
          {topBulletins.map((art, idx) => (
            <Pressable
              key={art.id}
              onPress={() => onSelectArticle(art)}
              style={styles.bulletinCard}
            >
              <View style={styles.cardTop}>
                <View style={styles.badges}>
                  <Text style={styles.indexNum}>#{idx + 1}</Text>
                  <GsBadge paper={art.gsPaper} />
                  <Text style={styles.codeTag}>{art.syllabusMapping.syllabusCode}</Text>
                  <RelevanceBadge prefix="Prelims" level={art.relevance.prelimsLevel} />
                  <RelevanceBadge prefix="Mains" level={art.relevance.mainsLevel} />
                </View>
              </View>

              <Text style={styles.bulletinTitle}>{art.title}</Text>

              <View style={styles.points}>
                {art.bulletins.slice(1).map((point, pIdx) => (
                  <View key={pIdx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>▸</Text>
                    <Text style={styles.bulletText}>{point}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.sourceStrip}>
                <Text style={styles.miniHeading}>SOURCES: </Text>
                {art.sourceRefs.slice(0, 3).map((ref, sIdx) => (
                  <Pressable
                    key={sIdx}
                    onPress={() => void Linking.openURL(ref.url)}
                    style={styles.refPill}
                  >
                    <Text style={styles.refPillText}>{ref.label} ↗</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 1140, width: '100%', alignSelf: 'center' },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  heroLeft: { flex: 1, minWidth: 260, gap: 5 },
  heroEyebrow: { color: '#34D399', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', lineHeight: 27 },
  heroSub: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
  heroStats: { flexDirection: 'row', gap: 10 },
  statTile: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    minWidth: 82,
  },
  statNum: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  statLbl: { color: '#94A3B8', fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  subNavRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  subTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#E2E8F0',
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  subTab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 9 },
  subTabActive: { backgroundColor: '#FFFFFF' },
  subTabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  subTabTextActive: { color: COLORS.ink, fontWeight: '800' },
  actionBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    minWidth: 120,
    alignItems: 'center',
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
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
  smallChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  smallChipActive: { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo },
  smallChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.muted },
  smallChipTextActive: { color: '#FFFFFF' },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  searchInput: {
    flex: 1,
    minWidth: 230,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
  },
  filterToggle: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  filterToggleActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  filterToggleText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  bannerAmber: {
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 12,
    padding: 12,
  },
  bannerAmberText: { fontSize: 12.5, color: COLORS.amberText, lineHeight: 18 },
  bannerInfo: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 12,
    padding: 10,
  },
  bannerInfoText: { fontSize: 12.5, color: COLORS.accentText, fontWeight: '600' },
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
  cardWide: { width: '49%' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  codeTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.indigoText,
    backgroundColor: COLORS.indigoSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  starBtn: { padding: 4 },
  starText: { fontSize: 18, color: '#94A3B8' },
  cardTitle: { fontSize: 15.5, fontWeight: '700', color: COLORS.ink, lineHeight: 22 },
  cardDesc: { fontSize: 13, color: '#475569', lineHeight: 19 },
  metaStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  staticBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  staticLbl: { fontSize: 9.5, fontWeight: '800', color: COLORS.muted, letterSpacing: 0.5 },
  staticTxt: { fontSize: 12, color: COLORS.inkSoft, fontWeight: '600' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  sourcesHint: { fontSize: 11.5, color: COLORS.muted, fontWeight: '500' },
  footerActions: { flexDirection: 'row', gap: 6 },
  inlineLink: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 7, backgroundColor: '#F1F5F9' },
  inlineLinkIndigo: { fontSize: 11.5, fontWeight: '700', color: COLORS.indigoText },
  inlineLinkAccent: { fontSize: 11.5, fontWeight: '700', color: COLORS.accentText },
  inlineLinkDark: { fontSize: 11.5, fontWeight: '700', color: COLORS.ink },
  stack: { gap: 12 },
  syllabusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  sylHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  feedCount: { fontSize: 11.5, fontWeight: '600', color: COLORS.muted },
  drillBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9 },
  drillBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  sylTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  sylSub: { fontSize: 13, color: COLORS.muted },
  sylGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 4 },
  sylCol: { flex: 1, minWidth: 240, gap: 6 },
  miniHeading: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, color: COLORS.muted },
  sylBullet: { fontSize: 12.5, color: COLORS.inkSoft, lineHeight: 18 },
  refPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  refPill: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  refPillText: { fontSize: 11.5, fontWeight: '600', color: COLORS.indigoText },
  linkedList: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    gap: 5,
  },
  linkedRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  linkedTitle: { flex: 1, fontSize: 12.5, color: COLORS.ink, fontWeight: '500' },
  linkedScore: { fontSize: 11.5, fontWeight: '700', color: COLORS.accentText },
  bulletinCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  indexNum: { fontSize: 13, fontWeight: '800', color: COLORS.muted },
  bulletinTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink, lineHeight: 23 },
  points: { gap: 6 },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bulletDot: { color: COLORS.accent, fontWeight: '700', fontSize: 13, lineHeight: 19 },
  bulletText: { flex: 1, fontSize: 13.5, color: COLORS.inkSoft, lineHeight: 20 },
  sourceStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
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
});
