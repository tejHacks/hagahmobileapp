import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HIGHLIGHT_COLORS, type HighlightColor, type VerseMark } from "../../utils/verseMarks";
import { fonts, type Theme } from "../themes/theme";

/** Bottom sheet for a selected verse: highlight colours, note, pin, copy, share. */
export default function VerseActionSheet({
  verseRef,
  mark,
  onColor,
  onNote,
  onTogglePin,
  onCopy,
  onShare,
  onClose,
  theme,
}: {
  verseRef: string;
  mark: VerseMark | undefined;
  onColor: (color: HighlightColor | null) => void;
  onNote: () => void;
  onTogglePin: () => void;
  onCopy: () => void;
  onShare: () => void;
  onClose: () => void;
  theme: Theme;
}) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const c = theme.colors;
  const pinned = !!mark?.pinned;
  const hasNote = !!mark?.note;

  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
      <View style={styles.handle} />

      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>VERSE SELECTED</Text>
          <Text style={styles.ref} numberOfLines={1}>{verseRef}</Text>
        </View>
        <TouchableOpacity style={styles.close} onPress={onClose} hitSlop={8} accessibilityLabel="Close">
          <Ionicons name="close" size={18} color={c.textMuted} />
        </TouchableOpacity>
      </View>

      <Text style={styles.label}>Highlight</Text>
      <View style={styles.swatches}>
        {HIGHLIGHT_COLORS.map((h) => {
          const on = mark?.color === h.id;
          return (
            <TouchableOpacity
              key={h.id}
              style={styles.swatchWrap}
              onPress={() => onColor(on ? null : h.id)}
              accessibilityRole="button"
              accessibilityLabel={`${h.label} highlight`}
              accessibilityState={{ selected: on }}
            >
              <View style={[styles.swatch, { backgroundColor: h.light }, on && styles.swatchOn]}>
                {on ? <Ionicons name="checkmark" size={18} color="#111111" /> : null}
              </View>
              <Text style={[styles.swatchLabel, on && styles.swatchLabelOn]}>{h.label}</Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={styles.swatchWrap}
          onPress={() => onColor(null)}
          accessibilityRole="button"
          accessibilityLabel="Remove highlight"
        >
          <View style={[styles.swatch, styles.swatchNone]}>
            <Ionicons name="remove-outline" size={20} color={c.textFaint} style={{ transform: [{ rotate: "-45deg" }] }} />
          </View>
          <Text style={styles.swatchLabel}>None</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actions}>
        <Action icon={hasNote ? "create" : "create-outline"} label={hasNote ? "Edit note" : "Note"} onPress={onNote} styles={styles} theme={theme} />
        <Action icon={pinned ? "bookmark" : "bookmark-outline"} label={pinned ? "Pinned" : "Pin"} onPress={onTogglePin} active={pinned} styles={styles} theme={theme} />
        <Action icon="copy-outline" label="Copy" onPress={onCopy} styles={styles} theme={theme} />
        <Action icon="share-outline" label="Share" onPress={onShare} styles={styles} theme={theme} />
      </View>
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  active,
  styles,
  theme,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  active?: boolean;
  styles: ReturnType<typeof createStyles>;
  theme: Theme;
}) {
  return (
    <TouchableOpacity
      style={[styles.action, active && styles.actionOn]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={active ? theme.colors.onAccent : theme.colors.textPrimary} />
      <Text style={[styles.actionText, active && styles.actionTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  const dark = theme.scheme === "dark";
  return StyleSheet.create({
    sheet: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: c.bgElevated,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 22,
      paddingTop: 10,
      borderTopWidth: dark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: -10 },
      shadowOpacity: dark ? 0.5 : 0.14,
      shadowRadius: 24,
      elevation: 24,
      zIndex: 200,
    },
    handle: { alignSelf: "center", width: 38, height: 4, borderRadius: 2, backgroundColor: c.borderStrong, marginBottom: 16 },
    headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.2, color: c.gold },
    ref: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: c.textPrimary, marginTop: 2 },
    close: {
      width: 36, height: 36, borderRadius: 18,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.bgSurface,
    },
    label: { fontSize: 12, fontWeight: "600", color: c.textMuted, marginTop: 20, marginBottom: 10 },
    swatches: { flexDirection: "row", justifyContent: "space-between" },
    swatchWrap: { alignItems: "center", gap: 6, minWidth: 52 },
    swatch: {
      width: 44, height: 44, borderRadius: 22,
      alignItems: "center", justifyContent: "center",
      borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.12)",
    },
    swatchOn: { borderWidth: 2.5, borderColor: c.textPrimary },
    swatchNone: { backgroundColor: c.bgElevated, borderWidth: 1, borderColor: c.borderStrong },
    swatchLabel: { fontSize: 11, fontWeight: "600", color: c.textMuted },
    swatchLabelOn: { color: c.textPrimary, fontWeight: "800" },
    actions: { flexDirection: "row", gap: 10, marginTop: 22 },
    action: {
      flex: 1, height: 68, borderRadius: 16,
      alignItems: "center", justifyContent: "center", gap: 6,
      backgroundColor: c.bgSurface,
    },
    actionOn: { backgroundColor: c.accent },
    actionText: { fontSize: 12, fontWeight: "600", color: c.textPrimary },
    actionTextOn: { color: c.onAccent, fontWeight: "700" },
  });
}
