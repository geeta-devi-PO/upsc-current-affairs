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
import { COLORS, GS_BADGE_STYLES } from '../theme';

interface ArticleModalProps {
  article: HtArticle | null;
  bookmarked: boolean;
  onClose: () => void;
  onToggleBookmark: (article: HtArticle) => void;
  onEnhanceAi: (article: HtArticle) => Promise<string | null>;
}

export default function ArticleModal({
  article,
  bookmarked,
  onClose,
  onToggleBookmark,
  onEnhanceAi,
}: ArticleModalProps) {
  const [enhancing, setEnhancing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  if (!article) return null;
  const gsStyle = GS_BADGE_STYLES[article.gsPaper];

  async function handleEnhance() {
    if (!article || enhancing) return;
    setEnhancing(true);
    setAiNote(null);
    const err = await onEnhanceAi(article);
    setEnhancing(false);
    if (err) setAiNote(err);
  }

  return (
    <Modal visible={Boolean(article)} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerTags}>
              <View
                style={[
                  styles.gsBadge,
                  { backgroundColor: gsStyle.bg, borderColor: gsStyle.border },
                ]}
              >
                <Text style={[styles.gsText, { color: gsStyle.text }]}>{article.gsPaper}</Text>
              </View>
              <Text style={styles.scoreBadge}>UPSC Score: {article.upscScore}/100</Text>
              {article.aiEnhanced && <Text style={styles.aiBadge}>AI Enhanced</Text>}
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

            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>SUMMARY BULLETIN POINTS</Text>
              {article.bulletins.map((point, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{point}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.sectionBox, styles.prelimsBox]}>
              <Text style={[styles.sectionLabel, { color: COLORS.accentText }]}>
                PRELIMS READY FACT
              </Text>
              <Text style={styles.calloutText}>{article.prelimsFact}</Text>
            </View>

            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>MAINS ANSWER PERSPECTIVE</Text>
              <Text style={styles.calloutText}>{article.mainsAngle}</Text>
            </View>

            {aiNote ? <Text style={styles.note}>{aiNote}</Text> : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => onToggleBookmark(article)}
              style={[styles.btn, bookmarked ? styles.btnActive : styles.btnOutline]}
            >
              <Text style={[styles.btnText, bookmarked && { color: '#FFFFFF' }]}>
                {bookmarked ? '★ Saved' : '☆ Save Note'}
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
                <Text style={styles.btnText}>✨ AI Deep Brief</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => void Linking.openURL(article.link)}
              style={[styles.btn, styles.btnPrimary]}
            >
              <Text style={styles.btnPrimaryText}>Read on HT ↗</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 740,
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
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: '#0F172A',
  },
  headerTags: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  gsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  gsText: { fontSize: 11, fontWeight: '700' },
  scoreBadge: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  aiBadge: {
    backgroundColor: '#10B981',
    color: '#022C22',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  closeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  body: { flex: 1 },
  bodyContent: { padding: 18, gap: 14 },
  cover: { width: '100%', height: 190, borderRadius: 12, backgroundColor: '#E2E8F0' },
  meta: { fontSize: 12, color: COLORS.muted, fontWeight: '500' },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.ink, lineHeight: 27 },
  desc: { fontSize: 14, color: '#334155', lineHeight: 21 },
  sectionBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    padding: 14,
    gap: 8,
  },
  prelimsBox: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#A7F3D0',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: COLORS.muted,
  },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bulletDot: { color: COLORS.accent, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  bulletText: { flex: 1, fontSize: 13.5, color: '#1E293B', lineHeight: 20 },
  calloutText: { fontSize: 13.5, color: '#0F172A', lineHeight: 20, fontWeight: '500' },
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
    minWidth: 110,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  btnActive: {
    backgroundColor: COLORS.accent,
  },
  btnPrimary: {
    backgroundColor: COLORS.primary,
  },
  btnText: { fontSize: 13, fontWeight: '600', color: COLORS.ink },
  btnPrimaryText: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
});

