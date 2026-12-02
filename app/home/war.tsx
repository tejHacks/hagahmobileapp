


import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import { speakable } from "../../utils/speech";
import { markToday } from "../../utils/streak";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Theme, fonts, useTheme } from "../../components/themes/theme";
import Navbar from "../../components/ui/Navbar";
import { bibleBooks } from "../../data/bible";
import { booksByIssue } from "../../data/books_war_recommended";
import { battleCards, type BattleCard } from "../../data/war_declarations";
import { getDb } from "../../utils/database";

const NAME_KEY = "hagah_warrior_name";

// ── pure helpers — defined outside component so useEffect deps stay clean ──
const fadeIn = (val: Animated.Value, duration = 400) =>
  Animated.timing(val, { toValue: 1, duration, useNativeDriver: true });

const fadeOut = (val: Animated.Value, duration = 220) =>
  Animated.timing(val, { toValue: 0, duration, useNativeDriver: true });

export default function WarScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [phase, setPhase] = useState<"loading" | "welcome" | "name" | "main">("loading");
  const [userName, setUserName] = useState("");
  const [inputValue, setInputValue] = useState("");
  const [selected, setSelected] = useState<BattleCard>(battleCards[0]);
  const [battleIndex, setBattleIndex] = useState(0);
  const [speakingTitle, setSpeakingTitle] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const prayerPrompts = [
    "Pray until your heart becomes still before God.",
    "Pray in the Spirit. Pray with understanding. Bring this battle before God.",
    "Do not rush this moment. Stay with God.",
    "Let Scripture shape your prayer, not your fear.",
    "Ask the Holy Spirit to expose what you cannot see for yourself.",
  ];
  const [promptIndex, setPromptIndex] = useState(() => Math.floor(Math.random() * prayerPrompts.length));
  const [resolvedScriptures, setResolvedScriptures] = useState<Record<string, string | null>>({});
  const resolvedCacheRef = useRef<Record<string, string | null>>({});

  const parseReference = React.useCallback((ref: string) => {
    const r = ref.trim();
    const lower = r.toLowerCase();
    // Try matching by book name, id, or common variants (singular/plural/abbrev)
    let bookMatch = null as (typeof bibleBooks)[0] | null;
    for (const b of bibleBooks) {
      const name = b.name.toLowerCase();
      const id = b.id.toLowerCase();
      const variants = new Set<string>([
        name,
        id,
        name.replace(/\s+/g, ""),
        name.replace(/s$/, ""),
      ]);
      for (const v of variants) {
        if (v && lower.startsWith(v)) {
          bookMatch = b;
          break;
        }
      }
      if (bookMatch) break;
    }
    if (!bookMatch) return null;
    // remove the matched book name from the start (best-effort)
    let rest = r.slice(bookMatch.name.length).trim();
    if (!rest) rest = r.slice(bookMatch.id.length).trim();
    const first = rest.split(" ")[0] || rest;
    const [chapStr, verseStr] = first.split(":");
    const chapter = parseInt(chapStr, 10);
    if (isNaN(chapter)) return null;
    let startVerse = 1;
    let endVerse = 1;
    if (verseStr) {
      const parts = verseStr.split(/[-–—]/).map((s) => s.replace(/[^0-9]/g, "")).filter(Boolean);
      startVerse = parseInt(parts[0], 10) || 1;
      endVerse = parts[1] ? parseInt(parts[1], 10) || startVerse : startVerse;
    }
    return { bookId: bookMatch.id, chapter, startVerse, endVerse };
  }, []);

  const resolveReferenceText = React.useCallback(async (reference: string) => {
    if (Object.prototype.hasOwnProperty.call(resolvedCacheRef.current, reference)) {
      return resolvedCacheRef.current[reference];
    }
    const parsed = parseReference(reference);
    if (!parsed) return null;
    try {
      // Query only the needed verses (faster for large chapters like Psalms)
      const db = await getDb();
      const rows = await db.getAllAsync<{ verse: number; words_json: string }>(
        `SELECT verse, words_json FROM verses WHERE book = ? AND chapter = ? AND verse BETWEEN ? AND ? ORDER BY verse ASC`,
        [parsed.bookId, parsed.chapter, parsed.startVerse, parsed.endVerse]
      );
      const texts: string[] = [];
      for (const row of rows) {
        try {
          const words = JSON.parse(row.words_json) as { t: string }[];
          texts.push(words.map((w) => w.t).join(" "));
        } catch {
          // ignore malformed row
        }
      }
      const joined = texts.join(" ");
      resolvedCacheRef.current[reference] = joined || null;
      return joined || null;
    } catch (e) {
      console.warn("Resolve reference failed", reference, e);
      resolvedCacheRef.current[reference] = null;
      return null;
    }
  }, [parseReference]);

  const [pageFade] = useState(() => new Animated.Value(0));
  const [detailFade] = useState(() => new Animated.Value(1));
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // ── load saved name ──────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(NAME_KEY);
      if (saved) {
        setUserName(saved);
        setPhase("main");
      } else {
        setPhase("welcome");
      }
    })();
  }, []);

  // ── fade in whenever phase changes ───────────────────────────────────────
  useEffect(() => {
    if (phase === "loading") return;
    pageFade.setValue(0);
    fadeIn(pageFade, 380).start();
  }, [phase, pageFade]);

  useEffect(() => () => { Speech.stop(); }, []);

  // ── navigation helpers ───────────────────────────────────────────────────
  const goToName = () => {
    fadeOut(pageFade, 240).start(() => setPhase("name"));
  };

  const saveName = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    await AsyncStorage.setItem(NAME_KEY, trimmed);
    setUserName(trimmed);
    fadeOut(pageFade, 240).start(() => setPhase("main"));
  };

  const openBattle = (index: number) => {
    Speech.stop();
    setSpeakingTitle(null);
    detailFade.setValue(0);
    setBattleIndex(index);
    setSelected(battleCards[index]);
    setPromptIndex(index % prayerPrompts.length);
    setOpen(true);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    fadeIn(detailFade, 260).start();
  };

  const closeBattleRef = useRef(() => { });
  const closeBattle = () => {
    Speech.stop();
    setSpeakingTitle(null);
    setOpen(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  useEffect(() => {
    closeBattleRef.current = closeBattle;
  });

  // Android back closes an open battle before leaving the screen.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeBattleRef.current();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  // ── TTS declare ──────────────────────────────────────────────────────────
  const declaration = `In the name of Jesus, I, ${userName || "warrior"}, decree and declare: ${selected.declaration(userName || "warrior")}`;

  const handleDeclare = () => {
    if (speakingTitle === selected.title) {
      Speech.stop();
      setSpeakingTitle(null);
      return;
    }
    Speech.stop();
    setSpeakingTitle(selected.title);
    void markToday();
    const strong = `${declaration} I break every assignment of the enemy, and I take hold of the promises of God for my life. By the blood of Jesus and the power of the Holy Spirit, I stand firm and walk free.`;
    const text = `${selected.verse}. ${selected.scripture}. ${strong}`;
    Speech.speak(speakable(text), {
      rate: 0.9,
      onDone: () => setSpeakingTitle(null),
      onStopped: () => setSpeakingTitle(null),
      onError: () => setSpeakingTitle(null),
    });
  };

  const isSpeaking = speakingTitle === selected.title;

  // Resolve scripture texts (up to 3) from local DB when the battle changes
  useEffect(() => {
    let mounted = true;
    (async () => {
      setResolvedScriptures({});
      if (!selected?.scriptures) return;
      const list = selected.scriptures.slice(1, 4);
      for (const sc of list) {
        if (!mounted) return;
        if (sc.text) {
          setResolvedScriptures((s) => ({ ...s, [sc.reference]: sc.text ?? null }));
          resolvedCacheRef.current[sc.reference] = sc.text ?? null;
        } else {
          const txt = await resolveReferenceText(sc.reference);
          if (!mounted) return;
          setResolvedScriptures((s) => ({ ...s, [sc.reference]: txt ?? null }));
        }
      }
    })();
    return () => { mounted = false; };
  }, [battleIndex, selected, resolveReferenceText]);

  if (phase === "loading") return <View style={styles.safe} />;

  // ── WELCOME & NAME ───────────────────────────────────────────────────────
  if (phase === "welcome" || phase === "name") {
    const isName = phase === "name";
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right", "bottom"]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView contentContainerStyle={styles.gatePage} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Animated.View style={{ opacity: pageFade }}>
              <View style={styles.gateMark}>
                <Ionicons name={isName ? "person-outline" : "shield-outline"} size={24} color={theme.colors.gold} />
              </View>
              <Text style={styles.gateEyebrow}>{isName ? "ONE MORE THING" : "THE WAR ROOM"}</Text>
              <Text style={styles.gateTitle}>{isName ? "Who is going to war?" : "Fight with the Word"}</Text>

              {isName ? (
                <>
                  <Text style={styles.gateBody}>
                    Your name is spoken into every declaration, because these words are yours.
                  </Text>
                  <TextInput
                    style={styles.nameInput}
                    placeholder="Your name"
                    placeholderTextColor={theme.colors.textFaint}
                    value={inputValue}
                    onChangeText={setInputValue}
                    autoCapitalize="words"
                    returnKeyType="done"
                    onSubmitEditing={saveName}
                    autoFocus
                  />
                  <TouchableOpacity
                    style={[styles.primaryBtn, !inputValue.trim() && { opacity: 0.4 }]}
                    onPress={saveName}
                    disabled={!inputValue.trim()}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.primaryBtnText}>Continue</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.gateBody}>
                    Fear, lust, addiction, depression, confusion. Every battle you carry has already been answered
                    by the Word of God. Find that Word here, speak it out loud, and let it do what it was sent to do.
                  </Text>
                  <View style={styles.quote}>
                    <Text style={styles.quoteText}>
                      So shall my word be that goeth forth out of my mouth: it shall not return unto me void.
                    </Text>
                    <Text style={styles.quoteRef}>ISAIAH 55:11</Text>
                  </View>
                  <TouchableOpacity style={styles.primaryBtn} onPress={goToName} activeOpacity={0.85}>
                    <Text style={styles.primaryBtnText}>Enter the War Room</Text>
                    <Ionicons name="arrow-forward" size={17} color={theme.colors.onAccent} />
                  </TouchableOpacity>
                </>
              )}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  const books = booksByIssue[selected.recommendedReadingKey || selected.title] ?? [];
  const nextIndex = battleIndex + 1 < battleCards.length ? battleIndex + 1 : null;

  // ── MAIN ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <Animated.View style={{ flex: 1, opacity: pageFade }}>
        {/* Top bar */}
        {open ? (
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.backBtn} onPress={closeBattle} hitSlop={8} accessibilityRole="button">
              <Ionicons name="chevron-back" size={20} color={theme.colors.textPrimary} />
              <Text style={styles.backText}>All battles</Text>
            </TouchableOpacity>
            <Text style={styles.topCount}>
              {String(battleIndex + 1).padStart(2, "0")} / {battleCards.length}
            </Text>
          </View>
        ) : (
          <View style={styles.header}>
            <Text style={styles.eyebrow}>WAR WITH THE WORD</Text>
            <Text style={styles.title}>War Room</Text>
          </View>
        )}

        <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {!open ? (
            <>
              {/* Identity */}
              <View style={styles.identity}>
                <View style={styles.identityAvatar}>
                  <Text style={styles.identityInitial}>{(userName || "W").charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.identityLabel}>Fighting as</Text>
                  <Text style={styles.identityName} numberOfLines={1}>{userName}</Text>
                </View>
                <TouchableOpacity
                  style={styles.ghostBtn}
                  onPress={() => {
                    setInputValue(userName);
                    fadeOut(pageFade, 200).start(() => setPhase("name"));
                  }}
                >
                  <Text style={styles.ghostBtnText}>Change</Text>
                </TouchableOpacity>
              </View>

              {/* Intro */}
              <Text style={styles.lead}>
                Some battles are only won out loud. Choose what you are facing and fight it with Scripture.
              </Text>

              {/* Battle list */}
              <Text style={styles.listLabel}>CHOOSE YOUR BATTLE</Text>
              <View style={styles.grid}>
                {battleCards.map((b, i) => (
                  <Pressable
                    key={b.title}
                    onPress={() => openBattle(i)}
                    style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
                    accessibilityRole="button"
                    accessibilityLabel={b.title}
                  >
                    <View style={styles.tileIcon}>
                      <Ionicons name={b.icon as never} size={19} color={theme.colors.textPrimary} />
                    </View>
                    <Text style={styles.tileTitle} numberOfLines={2}>{b.title}</Text>
                    <Text style={styles.tileRef} numberOfLines={1}>{b.verse}</Text>
                  </Pressable>
                ))}
              </View>

              {/* Pray in the Spirit */}
              <View style={styles.note}>
                <Text style={styles.noteTitle}>Pray in the Spirit</Text>
                <Text style={styles.noteBody}>
                  Before or after you declare, pray in tongues and pray with understanding. You are not fighting
                  alone: the Spirit helps our infirmities and intercedes for us.
                </Text>
                <Text style={styles.noteRef}>ROMANS 8:26 · JUDE 1:20</Text>
              </View>
            </>
          ) : (
            <Animated.View style={{ opacity: detailFade }}>
              {/* Title */}
              <View style={styles.battleHead}>
                <View style={styles.battleIcon}>
                  <Ionicons name={selected.icon as never} size={24} color={theme.colors.gold} />
                </View>
                <Text style={styles.battleTitle}>{selected.title}</Text>
                {selected.description ? <Text style={styles.battleDesc}>{selected.description}</Text> : null}
              </View>

              {/* Key verse */}
              <View style={styles.quote}>
                <Text style={styles.quoteText}>{selected.scripture}</Text>
                <Text style={styles.quoteRef}>{selected.verse.toUpperCase()}</Text>
              </View>

              {/* Declaration */}
              <View style={styles.declCard}>
                <Text style={styles.declEyebrow}>DECLARE THIS</Text>
                <Text style={styles.declText}>{declaration}</Text>
                <TouchableOpacity style={styles.declBtn} onPress={handleDeclare} activeOpacity={0.85}>
                  <Ionicons name={isSpeaking ? "stop" : "volume-high"} size={17} color="#111111" />
                  <Text style={styles.declBtnText}>{isSpeaking ? "Stop" : "Declare it aloud"}</Text>
                </TouchableOpacity>
              </View>

              {/* How to fight */}
              {selected.howToFight && selected.howToFight.length > 0 && (
                <Section title="How to fight" styles={styles}>
                  {selected.howToFight.map((step, i) => (
                    <View key={i} style={styles.step}>
                      <Text style={styles.stepNum}>{i + 1}</Text>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  ))}
                </Section>
              )}

              {/* More scriptures */}
              {selected.scriptures.length > 1 && (
                <Section title="Scriptures to stand on" styles={styles}>
                  {selected.scriptures.slice(1, 4).map((sc) => {
                    const text = sc.text ?? resolvedScriptures[sc.reference];
                    return (
                      <View key={sc.reference} style={styles.verseRow}>
                        <Text style={styles.verseRef}>{sc.reference}</Text>
                        <Text style={[styles.verseText, !text && { color: theme.colors.textFaint }]}>
                          {text ?? "Loading…"}
                        </Text>
                      </View>
                    );
                  })}
                </Section>
              )}

              {selected.prayer ? (
                <Section title="Pray through it" styles={styles}>
                  <Text style={styles.body}>{selected.prayer}</Text>
                </Section>
              ) : null}

              {selected.fasting ? (
                <Section title="Fast and seek God" styles={styles}>
                  <Text style={styles.body}>{selected.fasting}</Text>
                </Section>
              ) : null}

              {selected.repentance ? (
                <Section title="Heart check" styles={styles}>
                  <Text style={styles.body}>{selected.repentance}</Text>
                </Section>
              ) : null}

              <View style={styles.tip}>
                <Ionicons name="time-outline" size={18} color={theme.colors.gold} />
                <Text style={styles.tipText}>{prayerPrompts[promptIndex]}</Text>
              </View>

              {books.length > 0 && (
                <Section title="Further reading" styles={styles}>
                  {books.slice(0, 3).map((b) => {
                    const cut = b.lastIndexOf(" by ");
                    const [bookTitle, author] = cut > 0 ? [b.slice(0, cut), b.slice(cut + 4)] : [b, ""];
                    return (
                      <View key={b} style={styles.book}>
                        <View style={styles.bookSpine} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.bookTitle}>{bookTitle}</Text>
                          {author ? <Text style={styles.bookAuthor}>{author}</Text> : null}
                        </View>
                      </View>
                    );
                  })}
                </Section>
              )}

              {nextIndex !== null && (
                <Pressable
                  onPress={() => openBattle(nextIndex)}
                  style={({ pressed }) => [styles.nextCard, pressed && styles.tilePressed]}
                  accessibilityRole="button"
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nextLabel}>NEXT BATTLE</Text>
                    <Text style={styles.nextTitle}>{battleCards[nextIndex].title}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={20} color={theme.colors.textPrimary} />
                </Pressable>
              )}
            </Animated.View>
          )}

          <View style={{ height: 150 }} />
        </ScrollView>
      </Animated.View>

      <Navbar />
    </SafeAreaView>
  );
}

function Section({ title, styles, children }: { title: string; styles: ReturnType<typeof createStyles>; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  const dark = theme.scheme === "dark";
  const PAD = 22;

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bgBase },

    // Gate (welcome / name)
    gatePage: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 28, paddingVertical: 40 },
    gateMark: {
      width: 52, height: 52, borderRadius: 26,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: c.gold, marginBottom: 24,
    },
    gateEyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.4, color: c.gold },
    gateTitle: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 42, fontWeight: "700", color: c.textPrimary, marginTop: 10 },
    gateBody: { fontSize: 16, lineHeight: 25, color: c.textMuted, marginTop: 16 },
    nameInput: {
      marginTop: 28, height: 56, borderRadius: 16, paddingHorizontal: 18,
      fontSize: 17, color: c.textPrimary,
      backgroundColor: c.bgSurface, borderWidth: 1, borderColor: c.border,
    },
    primaryBtn: {
      marginTop: 28, height: 56, borderRadius: 16,
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
      backgroundColor: c.accent,
    },
    primaryBtnText: { fontSize: 16, fontWeight: "700", color: c.onAccent },

    // Headers
    header: { paddingHorizontal: PAD, paddingTop: 8, paddingBottom: 6 },
    eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.4, color: c.gold },
    title: { fontFamily: fonts.serif, fontSize: 32, fontWeight: "700", color: c.textPrimary, marginTop: 4 },
    topBar: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: PAD - 6, paddingTop: 6, paddingBottom: 6,
    },
    backBtn: { flexDirection: "row", alignItems: "center", gap: 2, paddingVertical: 8, paddingRight: 8 },
    backText: { fontSize: 16, fontWeight: "600", color: c.textPrimary },
    topCount: { fontSize: 12, fontWeight: "700", letterSpacing: 1.4, color: c.textFaint, marginRight: 6 },

    scrollContent: { paddingHorizontal: PAD, paddingTop: 12 },

    // List view
    identity: {
      flexDirection: "row", alignItems: "center", gap: 14,
      padding: 14, borderRadius: 18,
      backgroundColor: c.bgSurface,
    },
    identityAvatar: {
      width: 44, height: 44, borderRadius: 22,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.accent,
    },
    identityInitial: { fontFamily: fonts.serif, fontSize: 20, fontWeight: "700", color: c.onAccent },
    identityLabel: { fontSize: 12, color: c.textMuted },
    identityName: { fontSize: 17, fontWeight: "700", color: c.textPrimary, marginTop: 1 },
    ghostBtn: {
      paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
      borderWidth: 1, borderColor: c.border, backgroundColor: c.bgElevated,
    },
    ghostBtnText: { fontSize: 13, fontWeight: "600", color: c.textPrimary },

    lead: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 30, color: c.textPrimary, marginTop: 26 },
    listLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 2.2, color: c.textMuted, marginTop: 30, marginBottom: 14 },
    grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
    tile: {
      width: "48.4%",
      minHeight: 124,
      padding: 16,
      borderRadius: 20,
      backgroundColor: c.bgElevated,
      borderWidth: 1,
      borderColor: c.borderSubtle,
      justifyContent: "space-between",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: dark ? 0 : 0.04,
      shadowRadius: 8,
    },
    tilePressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
    tileIcon: {
      width: 38, height: 38, borderRadius: 12,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.bgSurface,
    },
    tileTitle: { fontSize: 16, lineHeight: 21, fontWeight: "700", color: c.textPrimary, marginTop: 16 },
    tileRef: { fontSize: 12, color: c.textMuted, marginTop: 3 },

    note: {
      marginTop: 28, paddingTop: 24,
      borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
    },
    noteTitle: { fontFamily: fonts.serif, fontSize: 20, fontWeight: "700", color: c.textPrimary },
    noteBody: { fontSize: 15, lineHeight: 23, color: c.textMuted, marginTop: 8 },
    noteRef: { fontSize: 11, fontWeight: "700", letterSpacing: 1.6, color: c.gold, marginTop: 12 },

    // Battle view
    battleHead: { paddingTop: 8 },
    battleIcon: {
      width: 52, height: 52, borderRadius: 26,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: c.gold,
    },
    battleTitle: { fontFamily: fonts.serif, fontSize: 38, lineHeight: 44, fontWeight: "700", color: c.textPrimary, marginTop: 18 },
    battleDesc: { fontSize: 16, lineHeight: 25, color: c.textMuted, marginTop: 10 },

    quote: { marginTop: 26, paddingLeft: 18, borderLeftWidth: 2, borderLeftColor: c.gold },
    quoteText: { fontFamily: fonts.serif, fontStyle: "italic", fontSize: 20, lineHeight: 31, color: c.textPrimary },
    quoteRef: { fontSize: 11, fontWeight: "700", letterSpacing: 1.8, color: c.gold, marginTop: 12 },

    // Light: a black card. Dark: a raised card edged in gold.
    declCard: {
      marginTop: 30, padding: 22, borderRadius: 24,
      backgroundColor: dark ? c.bgElevated : "#111111",
      borderWidth: dark ? 1 : 0,
      borderColor: dark ? "rgba(226,189,98,0.45)" : "transparent",
    },
    declEyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 2.2, color: dark ? c.gold : "#D9B45A" },
    declText: { fontFamily: fonts.serif, fontSize: 19, lineHeight: 30, color: "#F5F5F5", marginTop: 12 },
    declBtn: {
      marginTop: 20, height: 52, borderRadius: 16,
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
      backgroundColor: dark ? c.gold : "#FFFFFF",
    },
    declBtnText: { fontSize: 15, fontWeight: "700", color: "#111111" },

    section: {
      marginTop: 34, paddingTop: 26,
      borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
    },
    sectionTitle: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: c.textPrimary, marginBottom: 16 },
    body: { fontSize: 16, lineHeight: 26, color: c.textSecondary },

    step: { flexDirection: "row", gap: 14, marginBottom: 16 },
    stepNum: {
      width: 28, height: 28, borderRadius: 14, overflow: "hidden",
      textAlign: "center", lineHeight: 28,
      fontSize: 13, fontWeight: "700", color: c.textPrimary,
      backgroundColor: c.bgSurface,
    },
    stepText: { flex: 1, fontSize: 16, lineHeight: 25, color: c.textSecondary, paddingTop: 2 },

    verseRow: { marginBottom: 20 },
    verseRef: { fontSize: 12, fontWeight: "700", letterSpacing: 1.4, color: c.gold, textTransform: "uppercase" },
    verseText: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 27, color: c.textPrimary, marginTop: 6 },

    tip: {
      flexDirection: "row", gap: 12, alignItems: "flex-start",
      marginTop: 34, padding: 18, borderRadius: 18,
      backgroundColor: c.bgSurface,
    },
    tipText: { flex: 1, fontSize: 15, lineHeight: 23, color: c.textSecondary },

    book: { flexDirection: "row", gap: 14, alignItems: "center", marginBottom: 16 },
    bookSpine: { width: 4, height: 40, borderRadius: 2, backgroundColor: c.gold },
    bookTitle: { fontSize: 15, lineHeight: 21, fontWeight: "600", color: c.textPrimary },
    bookAuthor: { fontSize: 13, color: c.textMuted, marginTop: 2 },

    nextCard: {
      marginTop: 30, padding: 20, borderRadius: 20,
      flexDirection: "row", alignItems: "center",
      borderWidth: 1, borderColor: c.border,
    },
    nextLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 2, color: c.textMuted },
    nextTitle: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: c.textPrimary, marginTop: 4 },
  });
}
