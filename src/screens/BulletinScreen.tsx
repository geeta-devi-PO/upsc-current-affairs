import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { GsPaper, HtArticle } from '../types';
import { COLORS, GS_BADGE_STYLES } from '../theme';

interface BulletinScreenProps {
  articles: HtArticle[];
  onSelectArticle: (article: HtArticle) => void;
}

const PAPER_FILTERS: ('All' | GsPaper)[] = ['All', 'GS-II', 'GS-III', 'GS-I', 'GS-IV', 'Prelims'];

export default function BulletinScreen({ articles, onSelectArticle }: BulletinScreenProps) {
  const [paperFilter, setPaperFilter] = useState<'All' | GsPaper>('All');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const topBulletins = useMemo(() => {
    return articles
      .filter((a) => a.isUpscRelevant)
      .filter((a) => (paperFilter === 'All' ? true : a.gsPaper === paperFilter))
      .sort((a, b) => b.upscScore - a.upscScore)
      .slice(0, 15);
  }, [articles, paperFilter]);

  function buildMarkdownNotes(): string {
    const header = `# UPSC Daily Current Affairs Bulletin (${new Date().toLocaleDateString('en-IN')})\nSource: Hindustan Times RSS\n`;
    const body = topBulletins
      .map((art, idx) => {
        const bullets = art.bulletins.map((b) => `  - ${b}`).join('\n');
        return `\n## ${idx + 1}. [${art.gsPaper}] ${art.title}\n${bullets}\n  - Source: ${art.link}`;
      })
      .join('\n');
    return `${header}${body}`;
  }

  async function handleExportNotes() {
    const md = buildMarkdownNotes();
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(md);
      setCopiedNotice('Copied Markdown bulletin notes to clipboard!');
      setTimeout(() => setCopiedNotice(null), 3000);
      return;
    }
    await Share.share({ message: md, title: 'UPSC Daily Current Affairs Bulletin' });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <View style={styles.heroTextWrap}>
          <Text style={styles.heroEyebrow}>DAILY REVISION DIGEST</Text>
          <Text style={styles.heroTitle}>UPSC Summary Bulletins</Text>
          <Text style={styles.heroSub}>
            High-yield points distilled from Hindustan Times reports, mapped by GS Paper and Prelims/Mains takeaways.
          </Text>
        </View>
        <Pressable
          onPress={() => void handleExportNotes()}
          disabled={topBulletins.length === 0}
          style={styles.copyBtn}
        >
          <Text style={styles.copyBtnText}>Copy / Share Notes</Text>
        </Pressable>
      </View>

      {copiedNotice ? (
        <View style={styles.copiedBanner}>
          <Text style={styles.copiedText}>{copiedNotice}</Text>
        </View>
      ) : null}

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
            <Text style={[styles.chipText, paperFilter === p && styles.chipTextActive]}>{p}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {topBulletins.map((art, idx) => {
        const gsStyle = GS_BADGE_STYLES[art.gsPaper];
        return (
          <Pressable
            key={art.id}
            onPress={() => onSelectArticle(art)}
            style={styles.bulletinCard}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.indexNum}>#{idx + 1}</Text>
              <View
                style={[
                  styles.gsBadge,
                  { backgroundColor: gsStyle.bg, borderColor: gsStyle.border },
                ]}
              >
                <Text style={[styles.gsText, { color: gsStyle.text }]}>{art.gsPaper}</Text>
              </View>
              <Text style={styles.sectionTag}>{art.feedLabel}</Text>
            </View>

            <Text style={styles.title}>{art.title}</Text>

            <View style={styles.points}>
              {art.bulletins.slice(1).map((point, pIdx) => (
                <View key={pIdx} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>▸</Text>
                  <Text style={styles.bulletText}>{point}</Text>
                </View>
              ))}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 960, width: '100%', alignSelf: 'center' },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  heroTextWrap: { flex: 1, minWidth: 230, gap: 4 },
  heroEyebrow: { color: '#34D399', fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  heroTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  heroSub: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
  copyBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  copyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  copiedBanner: {
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 10,
    borderRadius: 10,
  },
  copiedText: { color: COLORS.accentText, fontSize: 12.5, fontWeight: '600' },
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
  bulletinCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  indexNum: { fontSize: 13, fontWeight: '800', color: COLORS.muted },
  gsBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  gsText: { fontSize: 11, fontWeight: '700' },
  sectionTag: { fontSize: 12, color: COLORS.muted, fontWeight: '500' },
  title: { fontSize: 16.5, fontWeight: '700', color: COLORS.ink, lineHeight: 23 },
  points: { gap: 7 },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bulletDot: { color: COLORS.accent, fontWeight: '700', fontSize: 13, lineHeight: 19 },
  bulletText: { flex: 1, fontSize: 13.5, color: '#334155', lineHeight: 20 },
});

