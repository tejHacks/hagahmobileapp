import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HIGHLIGHT_COLORS, highlightBackground, type HighlightColor, type VerseMark } from "../../utils/verseMarks";
import { fonts, type Theme } from "../themes/theme";

export type NoteDraft = { note: string; color: HighlightColor | null; pinned: boolean };

/**
 * Write or edit a note on a verse, and set its highlight and pin in the same place.
 * Mount it with a `key` per verse so the draft starts from that verse's mark.
 */
export default function NoteEditor({
  visible,
  verseRef,
  verseText,
  mark,
  onSave,
  onClose,
  theme,
}: {
  visible: boolean;
  verseRef: string;
  verseText: string;
  mark: VerseMark | undefined;
  onSave: (draft: NoteDraft) => void;
  onClose: () => void;
  theme: Theme;
}) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const dark = theme.scheme === "dark";
  const [note, setNote] = useState(mark?.note ?? "");
  const [color, setColor] = useState<HighlightColor | null>(mark?.color ?? null);
  const [pinned, setPinned] = useState(mark?.pinned ?? true);

  const save = () => onSave({ note, color, pinned });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Close note" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.handle} />
          <View style={styles.topRow}>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.topTitle}>Note</Text>
            <TouchableOpacity onPress={save} hitSlop={10}>
              <Text style={styles.saveLink}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
            <View style={[styles.verseCard, { backgroundColor: highlightBackground(color, dark) ?? theme.colors.bgSurface }]}>
              <Text style={styles.verseRef}>{verseRef.toUpperCase()}</Text>
              <Text style={styles.verseText} numberOfLines={6}>{verseText}</Text>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={styles.label}>Your note</Text>
              <TextInput
                style={styles.input}
                value={note}
                onChangeText={setNote}
                placeholder="What is God saying to you in this verse?"
                placeholderTextColor={theme.colors.textFaint}
                multiline
                textAlignVertical="top"
                autoFocus={!mark?.note}
              />
            </View>

            <View style={{ gap: 10 }}>
              <Text style={styles.label}>Highlight colour</Text>
              <View style={styles.swatches}>
                {HIGHLIGHT_COLORS.map((h) => {
                  const on = color === h.id;
                  return (
                    <TouchableOpacity
                      key={h.id}
                      onPress={() => setColor(on ? null : h.id)}
                      style={[styles.swatch, { backgroundColor: h.light }, on && styles.swatchOn]}
                      accessibilityLabel={`${h.label} highlight`}
                      accessibilityState={{ selected: on }}
                    />
                  );
                })}
              </View>
            </View>

            <View style={styles.pinRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pinTitle}>Pin this verse</Text>
                <Text style={styles.pinSub}>Keep it in your Pins tab</Text>
              </View>
              <Switch
                value={pinned}
                onValueChange={setPinned}
                trackColor={{ true: theme.colors.gold, false: theme.colors.bgSunken }}
                thumbColor="#FFFFFF"
              />
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={save} activeOpacity={0.85}>
              <Text style={styles.saveBtnText}>Save note</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  return StyleSheet.create({
    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: c.overlay },
    sheet: {
      maxHeight: "92%",
      backgroundColor: c.bgElevated,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 22,
      paddingTop: 10,
    },
    handle: { alignSelf: "center", width: 38, height: 4, borderRadius: 2, backgroundColor: c.borderStrong, marginBottom: 12 },
    topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
    cancel: { fontSize: 16, color: c.textMuted },
    topTitle: { fontSize: 16, fontWeight: "700", color: c.textPrimary },
    saveLink: { fontSize: 16, fontWeight: "700", color: c.textPrimary },
    verseCard: { padding: 16, borderRadius: 18, gap: 8 },
    verseRef: { fontSize: 11, fontWeight: "700", letterSpacing: 1.8, color: c.textPrimary, opacity: 0.75 },
    verseText: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 25, color: c.textPrimary },
    label: { fontSize: 12, fontWeight: "600", color: c.textMuted },
    input: {
      minHeight: 130,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: c.textPrimary,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 14,
      fontSize: 16,
      lineHeight: 23,
      color: c.textPrimary,
      backgroundColor: c.bgElevated,
    },
    swatches: { flexDirection: "row", gap: 14 },
    swatch: {
      width: 38, height: 38, borderRadius: 19,
      borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.12)",
    },
    swatchOn: { borderWidth: 2.5, borderColor: c.textPrimary },
    pinRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
      padding: 16, borderRadius: 16, backgroundColor: c.bgSurface,
    },
    pinTitle: { fontSize: 15, fontWeight: "600", color: c.textPrimary },
    pinSub: { fontSize: 13, color: c.textMuted, marginTop: 2 },
    saveBtn: {
      height: 54, borderRadius: 16,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.accent,
      marginBottom: 4,
    },
    saveBtnText: { fontSize: 16, fontWeight: "700", color: c.onAccent },
  });
}
