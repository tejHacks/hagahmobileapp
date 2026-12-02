import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { dayKey, useStreak } from "../../utils/streak";
import { fonts, useTheme, type Theme } from "../themes/theme";

// The streak greets the user once a day: the first time Home opens that day.
// The date is saved, so reopening the app later the same day does not show it again.
const SHOWN_KEY = "hagah_streak_popup_day";
let checkedThisLaunch = false;

/** A dismissible streak summary shown once per app launch. */
export default function StreakSheet() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { loaded, current, best, todayDone, week } = useStreak();
  const [visible, setVisible] = useState(false);

  // Wait for the saved days, so the popup never flashes a wrong count.
  useEffect(() => {
    if (!loaded || checkedThisLaunch) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const today = dayKey();
      const last = await AsyncStorage.getItem(SHOWN_KEY).catch(() => null);
      if (last === today) checkedThisLaunch = true;
      if (!alive || last === today) return;
      t = setTimeout(() => {
        if (!alive) return;
        // Recorded only once it is actually on screen.
        checkedThisLaunch = true;
        AsyncStorage.setItem(SHOWN_KEY, today).catch(() => { });
        setVisible(true);
      }, 600);
    })();
    return () => {
      alive = false;
      if (t) clearTimeout(t);
    };
  }, [loaded]);

  const close = () => setVisible(false);

  const sub = todayDone
    ? "You've shown up today. See you tomorrow."
    : current > 0
      ? "Meditate on today's word or read a chapter to keep it going."
      : "Meditate on today's word or read a chapter to begin.";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close} accessibilityLabel="Close streak">
        <Pressable style={styles.card} onPress={() => { }}>
          <TouchableOpacity style={styles.close} onPress={close} hitSlop={10} accessibilityLabel="Close">
            <Ionicons name="close" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.flame}>
            <Ionicons name={todayDone ? "flame" : "flame-outline"} size={26} color={theme.colors.gold} />
          </View>

          <Text style={styles.eyebrow}>YOUR STREAK</Text>
          {current > 0 ? (
            <>
              <Text style={styles.count}>{current}</Text>
              <Text style={styles.countLabel}>{current === 1 ? "day in a row" : "days in a row"}</Text>
            </>
          ) : (
            <Text style={styles.startTitle}>Start your streak today</Text>
          )}
          <Text style={styles.sub}>{sub}</Text>

          <View style={styles.week}>
            {week.map((d, i) => (
              <View key={d.key} style={styles.dayCol}>
                <View style={[styles.dot, d.active && styles.dotOn, i === 6 && !d.active && styles.dotToday]}>
                  {d.active ? <Ionicons name="checkmark" size={13} color={theme.colors.onAccent} /> : null}
                </View>
                <Text style={[styles.dayLabel, i === 6 && styles.dayLabelToday]}>{d.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.bestRow}>
            <Text style={styles.bestText}>Best streak</Text>
            <Text style={styles.bestValue}>{best} {best === 1 ? "day" : "days"}</Text>
          </View>

          <TouchableOpacity style={styles.button} onPress={close} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: c.overlay, alignItems: "center", justifyContent: "center", padding: 24 },
    card: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: c.bgElevated,
      borderRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 30,
      paddingBottom: 22,
      alignItems: "center",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
    },
    close: {
      position: "absolute",
      top: 14,
      right: 14,
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.bgSurface,
    },
    flame: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.gold,
      marginBottom: 16,
    },
    eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.4, color: c.gold },
    count: { fontFamily: fonts.serif, fontSize: 64, lineHeight: 72, fontWeight: "700", color: c.textPrimary, marginTop: 6 },
    startTitle: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 34, fontWeight: "700", color: c.textPrimary, marginTop: 10, textAlign: "center" },
    countLabel: { fontSize: 14, fontWeight: "600", color: c.textSecondary },
    sub: { fontSize: 14, lineHeight: 20, color: c.textMuted, textAlign: "center", marginTop: 10, paddingHorizontal: 8 },
    week: { flexDirection: "row", alignSelf: "stretch", justifyContent: "space-between", marginTop: 24 },
    dayCol: { alignItems: "center", gap: 7, flex: 1 },
    dot: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: c.bgSurface,
      alignItems: "center",
      justifyContent: "center",
    },
    dotOn: { backgroundColor: c.gold },
    dotToday: { borderWidth: 1.5, borderColor: c.gold, backgroundColor: "transparent" },
    dayLabel: { fontSize: 11, color: c.textFaint, fontWeight: "600" },
    dayLabelToday: { color: c.textPrimary, fontWeight: "800" },
    bestRow: {
      alignSelf: "stretch",
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 22,
      paddingTop: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.border,
    },
    bestText: { fontSize: 14, color: c.textMuted },
    bestValue: { fontSize: 14, fontWeight: "700", color: c.textPrimary },
    button: {
      alignSelf: "stretch",
      marginTop: 20,
      height: 52,
      borderRadius: 16,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonText: { fontSize: 15, fontWeight: "700", color: c.onAccent },
  });
}
