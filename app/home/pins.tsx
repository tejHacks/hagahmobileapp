import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Theme, fonts, useTheme } from "../../components/themes/theme";
import Navbar from "../../components/ui/Navbar";
import { getAllMarks, highlightDot, removeMark, type VerseMark } from "../../utils/verseMarks";

type Tab = "All" | "Highlights" | "Notes";
const TABS: Tab[] = ["All", "Highlights", "Notes"];

function savedLabel(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Saved Bible verses: everything pinned, highlighted or written about. */
export default function PinsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [marks, setMarks] = useState<VerseMark[] | null>(null);
  const [tab, setTab] = useState<Tab>("All");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setMarks(await getAllMarks());
    setRefreshing(false);
  }, []);

  // Reload whenever the tab comes into view, so new highlights show up.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const shown = useMemo(() => {
    const all = marks ?? [];
    if (tab === "Highlights") return all.filter((m) => m.color);
    if (tab === "Notes") return all.filter((m) => m.note);
    return all;
  }, [marks, tab]);

  const open = (m: VerseMark) => {
    router.push({ pathname: "/home/bible", params: { book: m.book, chapter: String(m.chapter), verse: m.verse } });
  };

  const remove = (m: VerseMark) => {
    Alert.alert("Remove from Pins?", `${m.ref} will lose its highlight${m.note ? ", note" : ""} and pin.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeMark(m.book, m.chapter, m.verse);
          void load();
        },
      },
    ]);
  };

  const count = marks?.length ?? 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>YOUR VERSES</Text>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Pins</Text>
          {count > 0 && <Text style={styles.count}>{count} {count === 1 ? "verse" : "verses"}</Text>}
        </View>
      </View>

      <View style={styles.segment} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = t === tab;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[styles.segmentItem, on && styles.segmentItemOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{t}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={theme.colors.textMuted}
          />
        }
      >
        {marks !== null && shown.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name={tab === "Notes" ? "create-outline" : "bookmark-outline"} size={24} color={theme.colors.gold} />
            </View>
            <Text style={styles.emptyTitle}>
              {tab === "All" ? "Nothing saved yet" : tab === "Highlights" ? "No highlights yet" : "No notes yet"}
            </Text>
            <Text style={styles.emptyText}>
              In the Bible, tap a verse to highlight it, write a note or pin it. It will be kept here.
            </Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.replace("/home/bible")} activeOpacity={0.85}>
              <Text style={styles.emptyBtnText}>Open the Bible</Text>
            </TouchableOpacity>
          </View>
        ) : (
          shown.map((m) => {
            const dot = highlightDot(m.color);
            return (
              <Pressable
                key={`${m.book}.${m.chapter}.${m.verse}`}
                onPress={() => open(m)}
                onLongPress={() => remove(m)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityHint="Opens this verse in the Bible. Long-press to remove."
              >
                <View style={styles.cardHead}>
                  {dot ? (
                    <View style={[styles.dot, { backgroundColor: dot }]} />
                  ) : (
                    <Ionicons name="bookmark" size={12} color={theme.colors.gold} />
                  )}
                  <Text style={styles.ref}>{m.ref.toUpperCase()}</Text>
                  <Text style={styles.date}>{savedLabel(m.updatedAt)}</Text>
                  <TouchableOpacity onPress={() => remove(m)} hitSlop={10} accessibilityLabel={`Remove ${m.ref}`}>
                    <Ionicons name="close" size={16} color={theme.colors.textFaint} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.verse}>{m.text}</Text>
                {m.note ? (
                  <View style={styles.note}>
                    <Ionicons name="create-outline" size={14} color={theme.colors.gold} style={{ marginTop: 3 }} />
                    <Text style={styles.noteText}>{m.note}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })
        )}
        <View style={{ height: 150 }} />
      </ScrollView>

      <Navbar />
    </SafeAreaView>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  const dark = theme.scheme === "dark";
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bgBase },
    header: { paddingHorizontal: 22, paddingTop: 8 },
    eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.4, color: c.gold },
    titleRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 2 },
    title: { fontFamily: fonts.serif, fontSize: 32, fontWeight: "700", color: c.textPrimary },
    count: { fontSize: 13, color: c.textMuted },

    segment: {
      flexDirection: "row",
      marginHorizontal: 22,
      marginTop: 16,
      padding: 4,
      gap: 4,
      borderRadius: 14,
      backgroundColor: c.bgSurface,
    },
    segmentItem: { flex: 1, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    segmentItemOn: {
      backgroundColor: c.bgElevated,
      shadowColor: "#000",
      shadowOpacity: dark ? 0 : 0.08,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: dark ? 0 : 1,
    },
    segmentText: { fontSize: 14, fontWeight: "600", color: c.textMuted },
    segmentTextOn: { color: c.textPrimary, fontWeight: "700" },

    list: { paddingHorizontal: 22, paddingTop: 18, gap: 12 },
    card: {
      padding: 18,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.borderSubtle,
      backgroundColor: c.bgElevated,
      gap: 10,
    },
    cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    ref: { fontSize: 12, fontWeight: "700", letterSpacing: 1.4, color: c.textPrimary, flexShrink: 1 },
    date: { marginLeft: "auto", fontSize: 12, color: c.textFaint, marginRight: 6 },
    verse: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 27, color: c.textPrimary },
    note: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: c.bgSurface,
    },
    noteText: { flex: 1, fontSize: 14, lineHeight: 20, color: c.textSecondary },

    empty: { alignItems: "center", paddingTop: 56, paddingHorizontal: 16 },
    emptyIcon: {
      width: 56, height: 56, borderRadius: 28,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: c.gold,
    },
    emptyTitle: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: c.textPrimary, marginTop: 18 },
    emptyText: { fontSize: 15, lineHeight: 22, color: c.textMuted, textAlign: "center", marginTop: 8 },
    emptyBtn: {
      marginTop: 22, height: 48, paddingHorizontal: 24, borderRadius: 14,
      alignItems: "center", justifyContent: "center", backgroundColor: c.accent,
    },
    emptyBtnText: { fontSize: 15, fontWeight: "700", color: c.onAccent },
  });
}
