import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { HtArticle, QuizAttempt } from '../types';
import { COLORS, GS_BADGE_STYLES } from '../theme';

interface SavedScreenProps {
  bookmarks: HtArticle[];
  attempts: QuizAttempt[];
  proxyUrl: string;
  onSaveProxyUrl: (url: string) => Promise<void>;
  onSelectArticle: (article: HtArticle) => void;
  onToggleBookmark: (article: HtArticle) => void;
}

export default function SavedScreen({
  bookmarks,
  attempts,
  proxyUrl,
  onSaveProxyUrl,
  onSelectArticle,
  onToggleBookmark,
}: SavedScreenProps) {
  const [proxyInput, setProxyInput] = useState(proxyUrl);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function handleSaveProxy() {
    await onSaveProxyUrl(proxyInput);
    setSavedNotice('Proxy / Backend URL updated.');
    setTimeout(() => setSavedNotice(null), 2500);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Bookmarked Current Affairs ({bookmarks.length})</Text>
        {bookmarks.length === 0 ? (
          <Text style={styles.muted}>
            Tap ☆ on any Hindustan Times article to save it for UPSC revision.
          </Text>
        ) : (
          bookmarks.map((art) => {
            const gsStyle = GS_BADGE_STYLES[art.gsPaper];
            return (
              <Pressable
                key={art.id}
                onPress={() => onSelectArticle(art)}
                style={styles.savedRow}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.gsBadge,
                        { backgroundColor: gsStyle.bg, borderColor: gsStyle.border },
                      ]}
                    >
                      <Text style={[styles.gsText, { color: gsStyle.text }]}>{art.gsPaper}</Text>
                    </View>
                    <Text style={styles.feedLabel}>{art.feedLabel}</Text>
                  </View>
                  <Text style={styles.itemTitle}>{art.title}</Text>
                </View>
                <Pressable onPress={() => onToggleBookmark(art)} style={styles.removeBtn}>
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </Pressable>
            );
          })
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Recent UPSC Quiz Attempts ({attempts.length})</Text>
        {attempts.length === 0 ? (
          <Text style={styles.muted}>Complete a practice quiz to track your daily accuracy.</Text>
        ) : (
          attempts.map((att) => {
            const pct = Math.round((att.correct / Math.max(att.total, 1)) * 100);
            return (
              <View key={att.id} style={styles.attemptRow}>
                <View>
                  <Text style={styles.attemptTitle}>
                    {att.gsFilter} Focus · {att.correct}/{att.total} Correct
                  </Text>
                  <Text style={styles.attemptDate}>
                    {new Date(att.completedAt).toLocaleString('en-IN')}
                  </Text>
                </View>
                <Text style={styles.attemptPct}>{pct}%</Text>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Collector Proxy &amp; AI Digest Settings</Text>
        <Text style={styles.muted}>
          Web browsers require `/api/news` (`npm run api`) to bypass RSS CORS. Native Android/iOS fetches Hindustan Times RSS directly unless a proxy URL is set below. Set `GEMINI_API_KEY` on the server to unlock &ldquo;AI Deep Brief&rdquo;.
        </Text>
        <TextInput
          value={proxyInput}
          onChangeText={setProxyInput}
          placeholder="Optional proxy base URL (e.g. http://localhost:3001)"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <Pressable onPress={() => void handleSaveProxy()} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>Save Backend URL</Text>
        </Pressable>
        {savedNotice ? <Text style={styles.savedText}>{savedNotice}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, maxWidth: 880, width: '100%', alignSelf: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  muted: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gsBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  gsText: { fontSize: 10.5, fontWeight: '700' },
  feedLabel: { fontSize: 11.5, color: COLORS.muted },
  itemTitle: { fontSize: 14, fontWeight: '600', color: COLORS.ink, lineHeight: 20 },
  removeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.redSoft,
  },
  removeText: { fontSize: 11.5, fontWeight: '700', color: COLORS.redText },
  attemptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  attemptTitle: { fontSize: 13.5, fontWeight: '600', color: COLORS.ink },
  attemptDate: { fontSize: 11.5, color: COLORS.muted },
  attemptPct: { fontSize: 15, fontWeight: '800', color: COLORS.accent },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
  },
  saveBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  savedText: { fontSize: 12, color: COLORS.accentText, fontWeight: '600' },
});

