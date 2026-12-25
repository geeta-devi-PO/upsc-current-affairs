import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { HtArticle } from '../types';
import { COLORS } from '../theme';
import { GsBadge, RelevanceBadge } from './PillBadges';

interface ArticleModalProps {
  article: HtArticle | null;
  bookmarked: boolean;
  onClose: () => void;
  onToggleBookmark: (article: HtArticle) => void;
  onEnhanceAi: (article: HtArticle) => Promise<string | null>;
  onPracticeArticle: (article: HtArticle) => void;
  onWriteMains: (article: HtArticle) => void;
  onScheduleReminder: (article: HtArticle, days: number) => void;
}

const SOURCE_TYPE_LABEL: Record<string, string> = {
  news: 'NEWS',
  official: 'GOVT',
  legislature: 'PARLIAMENT',
  judiciary: 'JUDICIARY',
  institution: 'AGENCY',
};

export default function ArticleModal({
  article,
  bookmarked,
  onClose,
  onToggleBookmark,
  onEnhanceAi,
  onPracticeArticle,
  onWriteMains,
  onScheduleReminder,
}: ArticleModalProps) {
  const [enhancing, setEnhancing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [remindedDays, setRemindedDays] = useState<number | null>(null);

  if (!article) return null;

  async function handleEnhance() {
    if (!article || enhancing) return;
    setEnhancing(true);
    setAiNote(null);
    const err = await onEnhanceAi(article);
    setEnhancing(false);
    if (err) setAiNote(err);
  }

  function handleRemind(days: number) {
    if (!article) return;
    onScheduleReminder(article, days);
    setRemindedDays(days);
    setTimeout(() => setRemindedDays(null), 2600);
  }

  return (
    <Modal visible={Boolean(article)} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerTags}>
              <GsBadge paper={article.gsPaper} />
              <Text style={styles.codeBadge}>{article.syllabusMapping.syllabusCode}</Text>
              <Text style={styles.scoreBadge}>UPSC {article.upscScore}/100</Text>
              {article.aiEnhanced ? <Text style={styles.aiBadge}>AI Brief</Text> : null}
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕ Close</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {article.imageUrl ? (
              <Image source={{ uri: article.imageUrl }} style={styles.cover} resizeMode="cover" />
            ) : null}

            <Text style={styles.meta}>
              {article.feedLabel} · {new Date(article.publishedTs).toLocaleString('en-IN')}
            </Text>
            <Text style={styles.title}>{article.title}</Text>
            <Text style={styles.desc}>{article.description}</Text>

            {/* 1. Syllabus Mapping */}
            <View style={[styles.sectionBox, styles.syllabusBox]}>
              <Text style={[styles.sectionLabel, { color: COLORS.indigoText }]}>
                1 · UPSC SYLLABUS MAPPING
              </Text>
              <Text style={styles.syllabusLine}>
                {article.syllabusMapping.paper} · {article.syllabusMapping.section}
              </Text>
              <Text style={styles.subText}>{article.syllabusMapping.subtopic}</Text>
            </View>

            {/* 2. Daily Brief Bulletins */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>2 · DAILY CURRENT AFFAIRS BRIEF</Text>
              {article.bulletins.map((point, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{point}</Text>
                </View>
              ))}
            </View>

            {/* 3. Static Subject Connections */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>3 · STATIC SUBJECT CONNECTIONS</Text>
              {article.staticConnections.map((st, idx) => (
                <View key={idx} style={styles.staticCard}>
                  <Text style={styles.staticHeader}>
                    {st.subject} · <Text style={{ color: COLORS.indigoText }}>{st.sourceBook}</Text>
                  </Text>
                  <Text style={styles.staticChapter}>{st.chapterOrProvision}</Text>
                  <Text style={styles.staticNote}>{st.conceptNote}</Text>
                </View>
              ))}
            </View>

            {/* 4. Prelims & Mains Relevance */}
            <View style={styles.relevanceGrid}>
              <View style={[styles.relCard, styles.prelimsCard]}>
                <View style={styles.relHeader}>
                  <RelevanceBadge prefix="Prelims" level={article.relevance.prelimsLevel} />
                  <Text style={styles.relScore}>{article.relevance.prelimsScore}%</Text>
                </View>
                <Text style={styles.relHeading}>High-Yield Fact</Text>
                <Text style={styles.relText}>{article.prelimsFact}</Text>
                <Text style={styles.relHint}>{article.relevance.prelimsFocus}</Text>
              </View>

              <View style={[styles.relCard, styles.mainsCard]}>
                <View style={styles.relHeader}>
                  <RelevanceBadge prefix="Mains" level={article.relevance.mainsLevel} />
                  <Text style={styles.relScore}>{article.relevance.mainsScore}%</Text>
                </View>
                <Text style={styles.relHeading}>Answer Dimensions</Text>
                {article.relevance.mainsDimensions.slice(0, 3).map((dim, i) => (
                  <Text key={i} style={styles.relText}>
                    ▸ {dim}
                  </Text>
                ))}
              </View>
            </View>

            {/* 5. Reliable Original Sources */}
            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>5 · RELIABLE ORIGINAL SOURCES</Text>
              <View style={styles.sourceList}>
                {article.sourceRefs.map((ref, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => void Linking.openURL(ref.url)}
                    style={styles.sourceRow}
                  >
                    <View style={styles.sourceTag}>
                      <Text style={styles.sourceTagText}>
                        {SOURCE_TYPE_LABEL[ref.type] ?? 'REF'}
                      </Text>
                    </View>
                    <Text style={styles.sourceLabel} numberOfLines={1}>
                      {ref.label}
                    </Text>
                    <Text style={styles.sourceArrow}>↗</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Quick Spaced Repetition Schedule */}
            <View style={styles.remindBox}>
              <Text style={styles.remindLabel}>Add to Revision Reminders:</Text>
              <View style={styles.remindBtns}>
                {[1, 3, 7].map((d) => (
                  <Pressable
                    key={d}
                    onPress={() => handleRemind(d)}
                    style={styles.remindChip}
                  >
                    <Text style={styles.remindChipText}>
                      {d === 1 ? 'Tomorrow' : `In ${d} days`}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {remindedDays ? (
                <Text style={styles.remindedOk}>
                  Scheduled for revision in {remindedDays} day{remindedDays > 1 ? 's' : ''}!
                </Text>
              ) : null}
            </View>

            {aiNote ? <Text style={styles.note}>{aiNote}</Text> : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => onToggleBookmark(article)}
              style={[styles.btn, bookmarked ? styles.btnActive : styles.btnOutline]}
            >
              <Text style={[styles.btnText, bookmarked && { color: '#FFFFFF' }]}>
                {bookmarked ? '★ Saved' : '☆ Save'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleEnhance()}
              disabled={enhancing}
              style={[styles.btn, styles.btnOutline]}
            >
              {enhancing ? (
                <ActivityIndicator size="small" color={COLORS.ink} />
              ) : (
                <Text style={styles.btnText}>AI Deep Brief</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onWriteMains(article);
              }}
              style={[styles.btn, styles.btnIndigo]}
            >
              <Text style={styles.btnPrimaryText}>Write Mains</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onPracticeArticle(article);
              }}
              style={[styles.btn, styles.btnPrimary]}
            >
              <Text style={styles.btnPrimaryText}>Practice MCQs →</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 780,
    maxHeight: '92%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
  },
  headerTags: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  codeBadge: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: 'rgba(99,102,241,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  scoreBadge: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  aiBadge: {
    backgroundColor: '#10B981',
    color: '#022C22',
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  closeBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  closeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  body: { flex: 1 },
  bodyContent: { padding: 18, gap: 14 },
  cover: { width: '100%', height: 185, borderRadius: 12, backgroundColor: '#E2E8F0' },
  meta: { fontSize: 12, color: COLORS.muted, fontWeight: '500' },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.ink, lineHeight: 27 },
  desc: { fontSize: 14, color: COLORS.inkSoft, lineHeight: 21 },
  sectionBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    padding: 14,
    gap: 8,
  },
  syllabusBox: {
    backgroundColor: COLORS.indigoSoft,
    borderColor: COLORS.indigoBorder,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.muted,
  },
  syllabusLine: { fontSize: 14.5, fontWeight: '700', color: COLORS.ink },
  subText: { fontSize: 13, color: COLORS.inkSoft, lineHeight: 19 },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bulletDot: { color: COLORS.accent, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  bulletText: { flex: 1, fontSize: 13.5, color: '#1E293B', lineHeight: 20 },
  staticCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 3,
  },
  staticHeader: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  staticChapter: { fontSize: 12, fontWeight: '600', color: COLORS.inkSoft },
  staticNote: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  relevanceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  relCard: {
    flex: 1,
    minWidth: 250,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  prelimsCard: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  mainsCard: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.blueBorder,
  },
  relHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  relScore: { fontSize: 12, fontWeight: '800', color: COLORS.ink },
  relHeading: { fontSize: 12, fontWeight: '700', color: COLORS.ink, marginTop: 2 },
  relText: { fontSize: 12.5, color: '#1E293B', lineHeight: 18 },
  relHint: { fontSize: 11.5, color: COLORS.accentText, lineHeight: 16, marginTop: 2 },
  sourceList: { gap: 7 },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  sourceTag: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  sourceTagText: { fontSize: 9.5, fontWeight: '800', color: '#334155' },
  sourceLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.ink },
  sourceArrow: { fontSize: 14, fontWeight: '700', color: COLORS.accent },
  remindBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 12,
    padding: 12,
  },
  remindLabel: { fontSize: 12, fontWeight: '700', color: COLORS.amberText },
  remindBtns: { flexDirection: 'row', gap: 6 },
  remindChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  remindChipText: { fontSize: 11.5, fontWeight: '700', color: COLORS.amberText },
  remindedOk: { width: '100%', fontSize: 12, fontWeight: '700', color: COLORS.accentText },
  note: {
    fontSize: 12,
    color: COLORS.amberText,
    backgroundColor: COLORS.amberSoft,
    padding: 10,
    borderRadius: 10,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  btn: {
    flexGrow: 1,
    minWidth: 105,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  btnActive: { backgroundColor: COLORS.accent },
  btnIndigo: { backgroundColor: COLORS.indigo },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink },
  btnPrimaryText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
});
