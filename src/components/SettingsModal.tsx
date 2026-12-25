import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { StudySettings } from '../types';
import { COLORS } from '../theme';

interface SettingsModalProps {
  visible: boolean;
  proxyUrl: string;
  settings: StudySettings;
  onClose: () => void;
  onSaveProxyUrl: (url: string) => Promise<void>;
  onSaveSettings: (next: StudySettings) => Promise<void>;
}

export default function SettingsModal({
  visible,
  proxyUrl,
  settings,
  onClose,
  onSaveProxyUrl,
  onSaveSettings,
}: SettingsModalProps) {
  const [proxyInput, setProxyInput] = useState(proxyUrl);
  const [goal, setGoal] = useState(settings.dailyMcqGoal);
  const [reminderTime, setReminderTime] = useState(settings.dailyReminderTime);
  const [instantExp, setInstantExp] = useState(settings.instantExplanation);
  const [showTimer, setShowTimer] = useState(settings.showExamTimer);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setProxyInput(proxyUrl);
    setGoal(settings.dailyMcqGoal);
    setReminderTime(settings.dailyReminderTime);
    setInstantExp(settings.instantExplanation);
    setShowTimer(settings.showExamTimer);
  }, [proxyUrl, settings, visible]);

  async function handleSave() {
    await Promise.all([
      onSaveProxyUrl(proxyInput),
      onSaveSettings({
        dailyMcqGoal: goal,
        dailyReminderTime: reminderTime.trim() || '07:30',
        instantExplanation: instantExp,
        showExamTimer: showTimer,
      }),
    ]);
    setNotice('Preferences & backend URL saved.');
    setTimeout(() => {
      setNotice(null);
      onClose();
    }, 800);
  }

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Study &amp; Collector Settings</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.section}>
              <Text style={styles.label}>Daily MCQ Target</Text>
              <View style={styles.chipRow}>
                {[10, 15, 20, 30].map((cnt) => (
                  <Pressable
                    key={cnt}
                    onPress={() => setGoal(cnt)}
                    style={[styles.chip, goal === cnt && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, goal === cnt && styles.chipTextActive]}>
                      {cnt} Qs/day
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Preferred Daily Revision Slot</Text>
              <View style={styles.chipRow}>
                {['06:30', '07:30', '18:00', '21:00'].map((slot) => (
                  <Pressable
                    key={slot}
                    onPress={() => setReminderTime(slot)}
                    style={[styles.chip, reminderTime === slot && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        reminderTime === slot && styles.chipTextActive,
                      ]}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Instant Per-Option Explanations</Text>
                <Text style={styles.hint}>
                  Show why each option is right/wrong immediately upon selecting.
                </Text>
              </View>
              <Switch
                value={instantExp}
                onValueChange={setInstantExp}
                trackColor={{ false: '#CBD5E1', true: COLORS.accent }}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Prelims Exam Pacing Timer</Text>
                <Text style={styles.hint}>
                  Track elapsed time during Daily MCQs and revision tests.
                </Text>
              </View>
              <Switch
                value={showTimer}
                onValueChange={setShowTimer}
                trackColor={{ false: '#CBD5E1', true: COLORS.accent }}
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Live RSS Proxy / Gemini Backend URL</Text>
              <Text style={styles.hint}>
                Web uses `/api/news` (`npm run api`). Native fetches Hindustan Times RSS directly unless a proxy URL is set here. Configure `GEMINI_API_KEY` on the server to unlock AI Deep Briefs &amp; Mains feedback.
              </Text>
              <TextInput
                value={proxyInput}
                onChangeText={setProxyInput}
                placeholder="Optional (e.g. http://localhost:3001)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={() => void handleSave()} style={styles.saveBtn}>
              <Text style={styles.saveText}>Save Settings</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
  },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  closeBtn: { padding: 6 },
  closeText: { color: '#CBD5E1', fontSize: 15, fontWeight: '700' },
  body: { padding: 18, gap: 16 },
  section: { gap: 8 },
  label: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink },
  hint: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  chipTextActive: { color: '#FFFFFF' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
  },
  notice: { fontSize: 12.5, fontWeight: '700', color: COLORS.accentText },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelText: { fontSize: 13, fontWeight: '600', color: COLORS.ink },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
  },
  saveText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});

