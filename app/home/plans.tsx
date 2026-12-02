import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Theme, fonts, useTheme } from "../../components/themes/theme";
import Navbar from "../../components/ui/Navbar";
import {
  bookName,
  chapterKey,
  chaptersPerDay,
  dayLabel,
  getPlan,
  readingPlans,
  type PlanChapter,
  type ReadingPlan,
} from "../../data/readingPlans";
import { planStatus, setChapterRead, startPlan, stopPlan, usePlans } from "../../utils/planProgress";

export default function PlansScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { state } = usePlans();

  const active = getPlan(state?.active);
  const progress = active && state ? state.plans[active.id] : undefined;
  const status = active ? planStatus(active, progress) : null;

  const openChapter = (c: PlanChapter) =>
    router.push({ pathname: "/home/bible", params: { book: c.book, chapter: String(c.chapter) } });

  const choose = (plan: ReadingPlan) => {
    if (active?.id === plan.id) return;
    const begin = () => void startPlan(plan.id);
    if (active && status && !status.finished) {
      Alert.alert(
        `Switch to ${plan.title}?`,
        `Your place in ${active.title} is saved, so you can come back to it.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Switch", onPress: begin },
        ],
      );
    } else {
      begin();
    }
  };

  const confirmStop = () => {
    if (!active) return;
    Alert.alert("Stop this plan?", "Your progress is kept if you start it again later.", [
      { text: "Cancel", style: "cancel" },
      { text: "Stop plan", style: "destructive", onPress: () => void stopPlan() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/home/bible"))}
          style={styles.back}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={20} color={theme.colors.textPrimary} />
          <Text style={styles.backText}>Bible</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>DAILY READING</Text>
        <Text style={styles.title}>Reading Plans</Text>
        <Text style={styles.lead}>Read a little every day. Go at your own pace: a missed day never puts you behind.</Text>

        {active && status && (
          <View style={styles.activeCard}>
            <View style={styles.activeHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.activeEyebrow}>YOUR PLAN</Text>
                <Text style={styles.activeTitle}>{active.title}</Text>
              </View>
              <Text style={styles.activePercent}>{status.percent}%</Text>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.max(status.percent, 2)}%` }]} />
            </View>
            <Text style={styles.activeMeta}>
              {status.finished
                ? "Plan complete. Well done, good and faithful servant."
                : `Day ${status.today + 1} of ${active.days} · ${status.daysDone} ${status.daysDone === 1 ? "day" : "days"} done`}
            </Text>

            {status.finished ? (
              <TouchableOpacity
                style={styles.activeBtn}
                onPress={() => void startPlan(active.id, { restart: true })}
                activeOpacity={0.85}
              >
                <Text style={styles.activeBtnText}>Start again</Text>
              </TouchableOpacity>
            ) : (
              <>
                <Text style={styles.todayLabel}>TODAY · {dayLabel(status.schedule[status.today]).toUpperCase()}</Text>
                {status.schedule[status.today].map((c) => {
                  const done = status.read.has(chapterKey(c));
                  return (
                    <View key={chapterKey(c)} style={styles.chapterRow}>
                      <TouchableOpacity
                        onPress={() => void setChapterRead(active.id, c, !done)}
                        hitSlop={8}
                        style={[styles.check, done && styles.checkOn]}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: done }}
                        accessibilityLabel={`${bookName(c.book)} ${c.chapter} read`}
                      >
                        {done ? <Ionicons name="checkmark" size={15} color="#111111" /> : null}
                      </TouchableOpacity>
                      <Pressable
                        style={({ pressed }) => [styles.chapterOpen, pressed && { opacity: 0.6 }]}
                        onPress={() => openChapter(c)}
                        accessibilityRole="button"
                        accessibilityLabel={`Read ${bookName(c.book)} ${c.chapter}`}
                      >
                        <Text style={[styles.chapterName, done && styles.chapterNameDone]}>
                          {bookName(c.book)} {c.chapter}
                        </Text>
                        <Text style={styles.readLink}>Read</Text>
                        <Ionicons name="chevron-forward" size={16} color={styles.readLink.color as string} />
                      </Pressable>
                    </View>
                  );
                })}

                {status.schedule.slice(status.today + 1, status.today + 4).length > 0 && (
                  <View style={styles.upNext}>
                    <Text style={styles.upNextLabel}>COMING UP</Text>
                    {status.schedule.slice(status.today + 1, status.today + 4).map((day, i) => (
                      <Text key={i} style={styles.upNextText}>
                        Day {status.today + i + 2}: {dayLabel(day)}
                      </Text>
                    ))}
                  </View>
                )}
              </>
            )}

            <TouchableOpacity onPress={confirmStop} style={styles.stop} hitSlop={8}>
              <Text style={styles.stopText}>Stop plan</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.sectionLabel}>{active ? "OTHER PLANS" : "CHOOSE A PLAN"}</Text>
        {readingPlans
          .filter((p) => p.id !== active?.id)
          .map((plan) => {
            const saved = state?.plans[plan.id];
            const s = saved ? planStatus(plan, saved) : null;
            return (
              <Pressable
                key={plan.id}
                onPress={() => choose(plan)}
                style={({ pressed }) => [styles.planCard, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel={`${plan.title}. ${plan.description}`}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.planTitle}>{plan.title}</Text>
                  <Text style={styles.planDesc}>{plan.description}</Text>
                  <Text style={styles.planMeta}>
                    {plan.days} days · about {chaptersPerDay(plan)} {chaptersPerDay(plan) === 1 ? "chapter" : "chapters"} a day
                    {s && s.percent > 0 ? ` · ${s.finished ? "finished" : `${s.percent}% read`}` : ""}
                  </Text>
                </View>
                <View style={styles.startBtn}>
                  <Text style={styles.startBtnText}>{s && s.percent > 0 && !s.finished ? "Resume" : "Start"}</Text>
                </View>
              </Pressable>
            );
          })}

        <View style={{ height: 150 }} />
      </ScrollView>

      <Navbar />
    </SafeAreaView>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  const dark = theme.scheme === "dark";
  // Light: a black card. Dark: a raised card edged in gold. Same look as the War Room declaration.
  const cardBg = dark ? c.bgElevated : "#111111";
  const cardText = "#F5F5F5";
  const cardGold = dark ? c.gold : "#D9B45A";

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bgBase },
    topBar: { paddingHorizontal: 14, paddingTop: 4 },
    back: { flexDirection: "row", alignItems: "center", gap: 2, paddingVertical: 8, alignSelf: "flex-start" },
    backText: { fontSize: 16, fontWeight: "600", color: c.textPrimary },

    scroll: { paddingHorizontal: 22, paddingTop: 4 },
    eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.4, color: c.gold },
    title: { fontFamily: fonts.serif, fontSize: 32, fontWeight: "700", color: c.textPrimary, marginTop: 4 },
    lead: { fontSize: 15, lineHeight: 22, color: c.textMuted, marginTop: 8 },

    activeCard: {
      marginTop: 24,
      padding: 22,
      borderRadius: 24,
      backgroundColor: cardBg,
      borderWidth: dark ? 1 : 0,
      borderColor: "rgba(226,189,98,0.45)",
    },
    activeHead: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    activeEyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.2, color: cardGold },
    activeTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, fontWeight: "700", color: cardText, marginTop: 6 },
    activePercent: { fontFamily: fonts.serif, fontSize: 26, fontWeight: "700", color: cardGold },
    bar: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.14)", marginTop: 18, overflow: "hidden" },
    barFill: { height: 6, borderRadius: 3, backgroundColor: cardGold },
    activeMeta: { fontSize: 13, color: "rgba(245,245,245,0.72)", marginTop: 10 },
    todayLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 1.6, color: cardGold, marginTop: 24, marginBottom: 6 },
    chapterRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: "rgba(255,255,255,0.14)",
    },
    check: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1.5,
      borderColor: "rgba(245,245,245,0.5)",
      alignItems: "center",
      justifyContent: "center",
    },
    checkOn: { backgroundColor: cardGold, borderColor: cardGold },
    chapterOpen: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
    chapterName: { flex: 1, fontFamily: fonts.serif, fontSize: 18, color: cardText },
    chapterNameDone: { color: "rgba(245,245,245,0.5)", textDecorationLine: "line-through" },
    readLink: { fontSize: 14, fontWeight: "600", color: cardGold },
    upNext: { marginTop: 18, gap: 4 },
    upNextLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 1.6, color: "rgba(245,245,245,0.55)", marginBottom: 4 },
    upNextText: { fontSize: 14, color: "rgba(245,245,245,0.8)" },
    activeBtn: {
      marginTop: 20,
      height: 50,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: dark ? c.gold : "#FFFFFF",
    },
    activeBtnText: { fontSize: 15, fontWeight: "700", color: "#111111" },
    stop: { alignSelf: "center", marginTop: 18, paddingVertical: 4 },
    stopText: { fontSize: 13, fontWeight: "600", color: "rgba(245,245,245,0.6)" },

    sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 2.2, color: c.textMuted, marginTop: 32, marginBottom: 12 },
    planCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 18,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.borderSubtle,
      backgroundColor: c.bgElevated,
      marginBottom: 12,
    },
    planTitle: { fontFamily: fonts.serif, fontSize: 19, fontWeight: "700", color: c.textPrimary },
    planDesc: { fontSize: 14, lineHeight: 20, color: c.textMuted, marginTop: 4 },
    planMeta: { fontSize: 12, fontWeight: "600", color: c.gold, marginTop: 8 },
    startBtn: {
      paddingHorizontal: 16,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.accent,
    },
    startBtnText: { fontSize: 14, fontWeight: "700", color: c.onAccent },
  });
}
