import { Ionicons } from "@expo/vector-icons";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import * as Speech from "expo-speech";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { Theme, fonts, useTheme } from "../../components/themes/theme";
import Navbar from "../../components/ui/Navbar";
import ShareCard from "../../components/ui/ShareCard";
import StreakSheet from "../../components/ui/StreakCard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { speakable } from "../../utils/speech";
import { markToday } from "../../utils/streak";
import { addDays, dayNumber, declarationForDate, parseIsoDay } from "../../utils/daily";
import { useLocalSearchParams } from "expo-router";

const TOTAL_READS = 5;
const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.olateju.hagahapp";

// How long the "caption copied" toast stays visible before it fades out.
const CAPTION_TOAST_DURATION_MS = 3200;

const SOUND_FILES = [
  {
    id: 1,
    title: "Golden Dawn",
    file: require("../../assets/audio/atlasaudio-ambient-atmosphere-511882.m4a"),
  },
  {
    id: 2,
    title: "Peaceful Harbor",
    file: require("../../assets/audio/denis-pavlov-music-beautiful-worship-piano-peaceful-music-240319.m4a"),
  },
  {
    id: 3,
    title: "Cedar Rest",
    file: require("../../assets/audio/desifreemusic-heart-of-faith-spiritual-oud-amp-ambient-pads-459631.m4a"),
  },
  {
    id: 4,
    title: "Still Waters",
    file: require("../../assets/audio/jessequinn-peaceful-piano-soaking-instrumental-worship-track-loops-223094.m4a"),
  },
  {
    id: 5,
    title: "Holy Quiet",
    file: require("../../assets/audio/samuelfjohanns-deep-soft-ambient-cue-276821.m4a"),
  },
  {
    id: 6,
    title: "Autumn Mercy",
    file: require("../../assets/audio/soundreality-autumn-ambient-420193.m4a"),
  },
  {
    id: 7,
    title: "Mountain Breath",
    file: require("../../assets/audio/the_mountain-spiritual-meditation-444137.m4a"),
  },
];

// Share-card styles. All dark enough for the white card text (see ShareCard.tsx).
const CARD_GRADIENTS: {
  name: string;
  colors: readonly [string, string, ...string[]];
}[] = [
  { name: "Onyx", colors: ["#0A0A0B", "#2A2A2E"] },
  { name: "Midnight", colors: ["#0B1020", "#1E2A44"] },
  { name: "Ink", colors: ["#1A1A1A", "#3A3A3A"] },
  { name: "Gold", colors: ["#2A2110", "#6B5320"] },
];

const TEXT_SIZE_KEY = "hagah_declaration_text_size";
const TEXT_SIZES = [
  { label: "Small", scale: 0.85 },
  { label: "Medium", scale: 1 },
  { label: "Large", scale: 1.15 },
  { label: "Extra large", scale: 1.3 },
];

/** The declaration for `dayOffset` days ago (0 = today), on the local calendar. */
function getDailyDeclaration(dayOffset = 0) {
  return declarationForDate(addDays(new Date(), -dayOffset));
}

function getDisplayDate(dayOffset: number) {
  const d = new Date();
  d.setDate(d.getDate() - dayOffset);
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function HomeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // A reminder notification opens Home on its own day (?date=2026-12-02).
  const params = useLocalSearchParams<{ date?: string }>();
  const [displayDayOffset, setDisplayDayOffset] = useState(0);
  const [openedDate, setOpenedDate] = useState<string | undefined>(undefined);
  if (params.date && params.date !== openedDate) {
    setOpenedDate(params.date);
    const d = parseIsoDay(params.date);
    if (d) setDisplayDayOffset(Math.max(0, dayNumber(new Date()) - dayNumber(d)));
  }
  const daily = useMemo(
    () => getDailyDeclaration(displayDayOffset),
    [displayDayOffset],
  );
  const dateLabel = useMemo(
    () => getDisplayDate(displayDayOffset),
    [displayDayOffset],
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentRead, setCurrentRead] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showSounds, setShowSounds] = useState(false);
  const [activeSound, setActiveSound] = useState<number | null>(null);
  const [soundPlaying, setSoundPlaying] = useState(false);

  const [sizeIdx, setSizeIdx] = useState(1);
  const [showTextSize, setShowTextSize] = useState(false);
  const scale = TEXT_SIZES[sizeIdx].scale;

  useEffect(() => {
    AsyncStorage.getItem(TEXT_SIZE_KEY)
      .then((v) => {
        const n = v == null ? NaN : Number(v);
        if (n >= 0 && n < TEXT_SIZES.length) setSizeIdx(n);
      })
      .catch(() => { });
  }, []);

  const changeSize = (delta: number) => {
    const next = Math.min(TEXT_SIZES.length - 1, Math.max(0, sizeIdx + delta));
    setSizeIdx(next);
    AsyncStorage.setItem(TEXT_SIZE_KEY, String(next)).catch(() => { });
  };

  const [showGradientPicker, setShowGradientPicker] = useState(false);
  const [selectedGradientIdx, setSelectedGradientIdx] = useState(0);
  const [generatingShare, setGeneratingShare] = useState(false);

  // Caption-copied toast — surfaces the fact that the share caption was
  // copied to the clipboard, since the native share sheet only shows the
  // image and gives the user no other signal that text came along too.
  const [showCaptionToast, setShowCaptionToast] = useState(false);
  const [toastOpacity] = useState(() => new Animated.Value(0));
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const soundRef = useRef<AudioPlayer | null>(null);
  const [pulse] = useState(() => new Animated.Value(1));
  const isMountedRef = useRef(true);
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);

  const fullSpeechText = speakable(`${daily.ref}. ${daily.scripture}. Today's declaration. ${daily.declaration}`);
  const combinedText = `${daily.ref}\n"${daily.scripture}"\n\nToday's Declaration:\n${daily.declaration}`;
  const shareCaption = `HAGAH\n\n${daily.ref}\n\n"${daily.scripture}"\n\nToday's Declaration:\n${daily.declaration}\n\nSpeak the Word. Shape your world.\n\nGet Hagah on Google Play:\n${PLAY_STORE_URL}`;

  useEffect(() => {
    isMountedRef.current = true;

    (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: "mixWithOthers",
        });
      } catch (e) {
        console.log("Audio mode config skipped:", e);
      }
    })();

    return () => {
      isMountedRef.current = false;
      Speech.stop();
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
      void (async () => {
        if (soundRef.current) {
          const currentSound = soundRef.current;
          soundRef.current = null;
          try {
            currentSound.pause();
          } catch { }
          try {
            currentSound.remove();
          } catch { }
        }
      })();
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      pulse.setValue(1);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.08,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseLoop.start();

    return () => {
      pulseLoop.stop();
      pulse.setValue(1);
    };
  }, [isPlaying, pulse]);

  const readNext = (count: number) => {
    if (count > TOTAL_READS) {
      if (isMountedRef.current) {
        setIsPlaying(false);
        setCurrentRead(0);
      }
      return;
    }

    if (!isMountedRef.current) return;

    setCurrentRead(count);
    Speech.speak(fullSpeechText, {
      rate: 0.92,
      onDone: () => {
        if (isMountedRef.current) {
          readNext(count + 1);
        }
      },
      onStopped: () => {
        if (isMountedRef.current) {
          setIsPlaying(false);
          setCurrentRead(0);
        }
      },
      onError: () => {
        if (isMountedRef.current) {
          setIsPlaying(false);
          setCurrentRead(0);
        }
      },
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      Speech.stop();
      if (isMountedRef.current) {
        setIsPlaying(false);
        setCurrentRead(0);
      }
      return;
    }

    if (!isMountedRef.current) return;

    setIsPlaying(true);
    void markToday();
    Speech.speak(
      "Let's meditate on this together. I'll read it to you five times. Say it out loud with me each time.",
      {
        onDone: () => {
          if (isMountedRef.current) {
            readNext(1);
          }
        },
      },
    );
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(combinedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  // Shows a small "caption copied" toast that fades in, holds, then fades
  // out on its own. Safe to call repeatedly — it just resets the timer.
  const showCopiedCaptionToast = () => {
    if (!isMountedRef.current) return;

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    setShowCaptionToast(true);
    Animated.timing(toastOpacity, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();

    toastTimeoutRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }).start(() => {
        if (isMountedRef.current) setShowCaptionToast(false);
      });
    }, CAPTION_TOAST_DURATION_MS);
  };

  // ---------------------------------------------------------------------
  // SHARE — generates the gradient card image via react-native-view-shot,
  // copies the caption text to the clipboard (expo-sharing can only hand
  // off one file, no accompanying text field — this is a share-sheet
  // platform limitation, not an expo-sharing gap), then opens the native
  // share sheet with the image so the user can paste the caption in. A
  // toast confirms the copy so the user actually knows the text is
  // riding along with the image, instead of just hoping they remember.
  // ---------------------------------------------------------------------
  const generateAndShareCard = async (gradientIdx: number) => {
    setSelectedGradientIdx(gradientIdx);
    setShowGradientPicker(false);
    setGeneratingShare(true);

    try {
      // let the off-screen card re-render with the newly picked gradient
      // before we snapshot it
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await new Promise((resolve) => setTimeout(resolve, 50));

      const uri = await captureRef(cardRef, {
        format: "png",
        quality: 1,
      });

      await Clipboard.setStringAsync(shareCaption);
      showCopiedCaptionToast();

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: "Share this declaration",
        });
      } else {
        // No share sheet available on this device — fall back to a
        // text-only share so the user isn't left with nothing.
        await Share.share({ message: shareCaption });
      }
    } catch (error) {
      console.log("Share card error:", error);
    } finally {
      setGeneratingShare(false);
    }
  };

  const handleSoundSelect = async (soundId: number) => {
    try {
      if (soundRef.current) {
        soundRef.current.pause();
        soundRef.current.remove();
        soundRef.current = null;
      }

      const selected = SOUND_FILES.find(
        (sound) => sound.id === soundId,
      );

      if (!selected) return;

      const sound = createAudioPlayer(selected.file);
      sound.loop = true;
      sound.play();

      soundRef.current = sound;
      setActiveSound(soundId);
      setSoundPlaying(true);
      setShowSounds(false);
    } catch (error) {
      console.log("Sound play error:", error);
    }
  };

  const handleToggleSound = async () => {
    if (soundPlaying && soundRef.current) {
      soundRef.current.pause();
      soundRef.current.remove();
      soundRef.current = null;
      setSoundPlaying(false);
      setActiveSound(null);
      return;
    }
    if (!activeSound) {
      setShowSounds(true);
      return;
    }
    await handleSoundSelect(activeSound);
  };

  const handlePreviousDay = () => {
    setDisplayDayOffset((value) => value + 1);
  };
  const canGoForward = displayDayOffset > 0;
  const handleNextDay = () => {
    if (!canGoForward) return;
    setDisplayDayOffset((value) => Math.max(0, value - 1));
  };

  return (
    <SafeAreaView
      style={styles.safe}
      edges={["top", "left", "right", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brandSub}>SPEAK THE WORD</Text>
            <Text style={styles.brand}>
              Hagah <Text style={styles.brandHebrew}>הגה</Text>
            </Text>
          </View>

          <View style={styles.headerButtons}>
            <TouchableOpacity
              style={styles.headerButton}
              activeOpacity={0.75}
              onPress={() => setShowTextSize(true)}
              accessibilityRole="button"
              accessibilityLabel="Text size"
            >
              <Text style={styles.headerAa}>Aa</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              activeOpacity={0.75}
              onPress={() => setShowSounds(true)}
              accessibilityRole="button"
              accessibilityLabel="Ambient sounds"
            >
              <Ionicons
                name={soundPlaying ? "musical-notes" : "musical-note-outline"}
                size={18}
                color={theme.colors.textPrimary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* DAY / DATE */}
        <View style={styles.dateRow}>
          <TouchableOpacity
            style={styles.dateArrow}
            onPress={handlePreviousDay}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={17} color={theme.colors.accent} />
          </TouchableOpacity>

          <View style={styles.dateCenter}>
            <Text style={styles.dateRef}>{daily.ref}</Text>
            <Text style={styles.dateLabel}>{dateLabel}</Text>
          </View>

          <TouchableOpacity
            style={[styles.dateArrow, !canGoForward && styles.dateArrowDisabled]}
            onPress={handleNextDay}
            activeOpacity={canGoForward ? 0.7 : 1}
            disabled={!canGoForward}
          >
            <Ionicons
              name="chevron-forward"
              size={17}
              color={canGoForward ? theme.colors.accent : theme.colors.textDisabled}
            />
          </TouchableOpacity>
        </View>

        {/* SCRIPTURE */}
        <View style={styles.scriptureSection}>
          <View style={styles.ornament} />
          <Text style={[styles.scriptureText, { fontSize: Math.round(26 * scale), lineHeight: Math.round(39 * scale) }]}>
            “{daily.scripture}”
          </Text>
        </View>

        {/* DECLARATION */}
        <View style={styles.declarationSection}>
          <Text style={styles.sectionEyebrow}>TODAY&apos;S DECLARATION</Text>
          <Text style={[styles.declarationText, { fontSize: Math.round(19 * scale), lineHeight: Math.round(30 * scale) }]}>
            {daily.declaration}
          </Text>
        </View>

        {/* MEDITATION ACTION */}
        <View style={styles.meditationSection}>
          {isPlaying && (
            <Text style={styles.readingProgress}>
              MEDITATING · {currentRead} OF {TOTAL_READS}
            </Text>
          )}

          <Animated.View style={{ transform: [{ scale: pulse }] }}>
            <TouchableOpacity
              style={[styles.meditateButton, isPlaying && styles.meditateButtonActive]}
              onPress={handleTogglePlay}
              activeOpacity={0.86}
            >
              <View style={[styles.meditateIcon, isPlaying && styles.meditateIconActive]}>
                <Ionicons
                  name={isPlaying ? "pause" : "play"}
                  size={18}
                  color={isPlaying ? theme.colors.onAccent : theme.colors.accent}
                />
              </View>

              <View>
                <Text style={[styles.meditateTitle, isPlaying && { color: theme.colors.onAccent }]}>
                  {isPlaying ? "Meditating" : "Speak It"}
                </Text>
                <Text style={[styles.meditateSubtitle, isPlaying && { color: theme.colors.onAccent }]}>
                  {isPlaying ? `Reading ${currentRead} of ${TOTAL_READS}` : "Say the Word out loud"}
                </Text>
              </View>
            </TouchableOpacity>
          </Animated.View>

          <Text style={styles.meditateHint}>
            {isPlaying ? "Tap to stop" : "Read it. Speak it. Let the Word settle."}
          </Text>
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.action} onPress={handleCopy} activeOpacity={0.75}>
            <View style={[styles.actionIcon, copied && styles.actionIconActive]}>
              <Ionicons
                name={copied ? "checkmark" : "copy-outline"}
                size={17}
                color={copied ? theme.colors.onAccent : theme.colors.accent}
              />
            </View>
            <Text style={styles.actionLabel}>{copied ? "Copied" : "Copy"}</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity
            style={styles.action}
            onPress={() => setShowGradientPicker(true)}
            activeOpacity={0.75}
            disabled={generatingShare}
          >
            <View style={styles.actionIcon}>
              {generatingShare ? (
                <Ionicons name="hourglass-outline" size={17} color={theme.colors.accent} />
              ) : (
                <Ionicons name="share-outline" size={17} color={theme.colors.accent} />
              )}
            </View>
            <Text style={styles.actionLabel}>
              {generatingShare ? "Preparing…" : "Share"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* FOOTNOTE */}
        <View style={styles.footerMessage}>
          <View style={styles.footerLine} />
          <Text style={styles.footerText}>Speak the Word. Shape your world.</Text>
          <View style={styles.footerLine} />
        </View>

        {/* TEXT SIZE MODAL */}
        <Modal
          visible={showTextSize}
          transparent
          animationType="slide"
          onRequestClose={() => setShowTextSize(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalEyebrow}>READING</Text>
                  <Text style={styles.modalTitle}>Text Size</Text>
                </View>
                <TouchableOpacity style={styles.modalClose} onPress={() => setShowTextSize(false)} activeOpacity={0.8}>
                  <Ionicons name="close" size={19} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              </View>

              <View style={styles.sizePreview}>
                <Text style={[styles.sizePreviewText, { fontSize: Math.round(19 * scale), lineHeight: Math.round(30 * scale) }]}>
                  I can do all things through Christ which strengtheneth me.
                </Text>
              </View>

              <View style={styles.sizeStepper}>
                <TouchableOpacity
                  style={[styles.sizeBtn, sizeIdx === 0 && styles.sizeBtnDisabled]}
                  onPress={() => changeSize(-1)}
                  disabled={sizeIdx === 0}
                  accessibilityLabel="Smaller text"
                >
                  <Text style={[styles.sizeBtnText, { fontSize: 15 }]}>A</Text>
                </TouchableOpacity>
                <View style={styles.sizeTrack}>
                  {TEXT_SIZES.map((t, i) => (
                    <View key={t.label} style={[styles.sizeTick, i <= sizeIdx && styles.sizeTickOn]} />
                  ))}
                </View>
                <TouchableOpacity
                  style={[styles.sizeBtn, sizeIdx === TEXT_SIZES.length - 1 && styles.sizeBtnDisabled]}
                  onPress={() => changeSize(1)}
                  disabled={sizeIdx === TEXT_SIZES.length - 1}
                  accessibilityLabel="Larger text"
                >
                  <Text style={[styles.sizeBtnText, { fontSize: 23 }]}>A</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.sizeLabel}>{TEXT_SIZES[sizeIdx].label}</Text>
            </View>
          </View>
        </Modal>

        {/* SOUND MODAL */}
        <Modal
          visible={showSounds}
          transparent
          animationType="slide"
          onRequestClose={() => setShowSounds(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHandle} />

              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalEyebrow}>AMBIENT</Text>
                  <Text style={styles.modalTitle}>Sounds for Stillness</Text>
                </View>

                <TouchableOpacity
                  style={styles.modalClose}
                  onPress={() => setShowSounds(false)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={19} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalSubtitle}>
                Choose a sound to accompany your meditation.
              </Text>

              {SOUND_FILES.map((sound) => (
                <TouchableOpacity
                  key={sound.id}
                  style={[styles.soundRow, activeSound === sound.id && styles.soundRowActive]}
                  onPress={() => handleSoundSelect(sound.id)}
                  activeOpacity={0.82}
                >
                  <View style={styles.soundLabelGroup}>
                    <View style={[styles.soundIcon, activeSound === sound.id && styles.soundIconActive]}>
                      <Ionicons
                        name={activeSound === sound.id ? "musical-notes" : "volume-high-outline"}
                        size={15}
                        color={activeSound === sound.id ? theme.colors.onAccent : theme.colors.accent}
                      />
                    </View>
                    <Text style={styles.soundName}>{sound.title}</Text>
                  </View>

                  {activeSound === sound.id && soundPlaying ? (
                    <View style={styles.playingBadge}>
                      <Text style={styles.playingBadgeText}>PLAYING</Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={16} color={theme.colors.textFaint} />
                  )}
                </TouchableOpacity>
              ))}

              {activeSound !== null && (
                <TouchableOpacity
                  style={styles.modalButton}
                  onPress={handleToggleSound}
                  activeOpacity={0.85}
                >
                  <Ionicons name={soundPlaying ? "stop" : "play"} size={17} color={theme.colors.onAccent} />
                  <Text style={styles.modalButtonText}>
                    {soundPlaying ? "Stop sound" : "Play selected sound"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>

        {/* SHARE GRADIENT PICKER MODAL */}
        <Modal
          visible={showGradientPicker}
          transparent
          animationType="slide"
          onRequestClose={() => setShowGradientPicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHandle} />

              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalEyebrow}>SHARE</Text>
                  <Text style={styles.modalTitle}>Choose a Style</Text>
                </View>

                <TouchableOpacity
                  style={styles.modalClose}
                  onPress={() => setShowGradientPicker(false)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={19} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalSubtitle}>
                Pick a background for your declaration card. The caption text
                will be copied to your clipboard automatically and you&apos;ll see a
                confirmation, then just paste it in once the share sheet opens.
              </Text>

              <View style={styles.gradientGrid}>
                {CARD_GRADIENTS.map((g, i) => (
                  <TouchableOpacity
                    key={g.name}
                    style={styles.gradientSwatchWrap}
                    onPress={() => generateAndShareCard(i)}
                    activeOpacity={0.85}
                    disabled={generatingShare}
                  >
                    <LinearGradient
                      colors={g.colors}
                      style={styles.gradientSwatch}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    />
                    <Text style={styles.gradientName} numberOfLines={1}>
                      {g.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </Modal>

        {/* Off-screen share card — rendered so react-native-view-shot has a
            real laid-out node to capture, but positioned off the visible
            canvas so the user never sees it flash on screen. */}
        <View style={styles.offscreenCardWrap} pointerEvents="none">
          <ShareCard
            ref={cardRef}
            declaration={{ text: daily.declaration, reference: daily.ref }}
            gradient={CARD_GRADIENTS[selectedGradientIdx].colors}
          />
        </View>

        <View style={{ height: 150 }} />
      </ScrollView>

      {/* CAPTION COPIED TOAST — confirms the share text rode along with
          the image, since the native share sheet gives no signal of that
          on its own. Positioned above the Navbar, pointerEvents none so
          it never blocks taps. */}
      {showCaptionToast && (
        <Animated.View
          style={[styles.toastWrap, { opacity: toastOpacity }]}
          pointerEvents="none"
        >
          <View style={styles.toast}>
            <Ionicons name="checkmark-circle" size={16} color={theme.colors.accent} />
            <Text style={styles.toastText}>
              Caption copied. Paste it into your share text
            </Text>
          </View>
        </Animated.View>
      )}

      <StreakSheet />
      <Navbar />
    </SafeAreaView>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bgBase },
    scroll: { paddingHorizontal: 22, paddingTop: 8 },

    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 26,
    },
    brand: { fontFamily: fonts.serif, fontSize: 24, fontWeight: "700", letterSpacing: 0.5, color: c.textPrimary },
    brandHebrew: { fontSize: 18, fontWeight: "400", color: c.gold },
    brandSub: { marginBottom: 3, fontSize: 10, fontWeight: "700", letterSpacing: 2.4, color: c.gold },
    headerButtons: { flexDirection: "row", gap: 10 },
    headerAa: { fontFamily: fonts.serif, fontSize: 16, fontWeight: "700", color: c.textPrimary },
    headerButton: {
      width: 42, height: 42, borderRadius: 21,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.bgSurface,
    },

    dateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 30 },
    dateArrow: {
      width: 38, height: 38, borderRadius: 19,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.bgSurface, borderWidth: 1, borderColor: c.border,
    },
    dateArrowDisabled: { opacity: 0.35 },
    dateCenter: { alignItems: "center", justifyContent: "center" },
    dateRef: { fontSize: 12, fontWeight: "800", letterSpacing: 2.2, color: c.gold, textTransform: "uppercase" },
    dateLabel: { marginTop: 6, fontSize: 12, color: c.textMuted, letterSpacing: 0.4 },

    scriptureSection: { paddingVertical: 8, marginBottom: 34 },
    ornament: { alignSelf: "center", width: 36, height: 2, borderRadius: 1, backgroundColor: c.gold, marginBottom: 22 },
    scriptureText: {
      fontFamily: fonts.serif,
      color: c.textPrimary,
      textAlign: "center",
    },

    declarationSection: {
      paddingTop: 28, paddingBottom: 8,
      borderTopWidth: 1, borderTopColor: c.borderSubtle,
    },
    sectionEyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 2.2, color: c.gold, marginBottom: 14 },
    declarationText: {
      fontFamily: fonts.serif,
      color: c.textSecondary,
    },

    meditationSection: { alignItems: "center", marginTop: 28 },
    readingProgress: { marginBottom: 12, fontSize: 10, fontWeight: "800", letterSpacing: 2, color: c.gold },
    meditateButton: {
      width: 210, minHeight: 64, paddingHorizontal: 18,
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 13,
      backgroundColor: c.accent, borderRadius: 18,
      borderWidth: 1, borderColor: c.accent,
      shadowColor: c.accent, shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.18, shadowRadius: 12, elevation: 5,
    },
    meditateButtonActive: { backgroundColor: c.bgSurface, borderColor: c.accent },
    meditateIcon: {
      width: 40, height: 40, borderRadius: 20,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.bgBase, borderWidth: 1, borderColor: c.border,
    },
    meditateIconActive: { backgroundColor: c.accent, borderColor: c.accent },
    meditateTitle: { fontSize: 15, fontWeight: "800", color: c.onAccent, letterSpacing: 0.2 },
    meditateSubtitle: { marginTop: 2, fontSize: 10, color: c.onAccent, opacity: 0.72 },
    meditateHint: { marginTop: 11, fontSize: 10, color: c.textFaint, letterSpacing: 0.2 },

    actionsSection: {
      marginTop: 30, paddingVertical: 17,
      flexDirection: "row", alignItems: "center", justifyContent: "space-around",
      backgroundColor: c.bgSurface,
      borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.borderSubtle,
    },
    action: { flex: 1, alignItems: "center", justifyContent: "center", gap: 7 },
    actionIcon: {
      width: 38, height: 38, borderRadius: 19,
      alignItems: "center", justifyContent: "center",
      backgroundColor: c.bgElevated, borderWidth: 1, borderColor: c.border,
    },
    actionIconActive: { backgroundColor: c.accent, borderColor: c.accent },
    actionLabel: { fontSize: 9, color: c.textMuted, fontWeight: "700", letterSpacing: 0.2 },
    actionDivider: { width: 1, height: 28, backgroundColor: c.borderSubtle },

    footerMessage: { marginTop: 34, flexDirection: "row", alignItems: "center", gap: 10 },
    footerLine: { flex: 1, height: 1, backgroundColor: c.borderSubtle },
    footerText: { fontSize: 9, color: c.textFaint, letterSpacing: 1, textAlign: "center" },

    modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: c.overlay },
    modalCard: {
      backgroundColor: c.bgElevated, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24,
      borderTopLeftRadius: 26, borderTopRightRadius: 26,
      borderTopWidth: 1, borderColor: c.border,
    },
    modalHandle: {
      alignSelf: "center", width: 38, height: 4, borderRadius: 2,
      backgroundColor: c.borderStrong, marginBottom: 20,
    },
    modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    modalEyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 2.2, color: c.gold, marginBottom: 5 },
    sizePreview: {
      marginTop: 18, padding: 18, borderRadius: 16,
      backgroundColor: c.bgSurface,
    },
    sizePreviewText: { fontFamily: fonts.serif, color: c.textPrimary },
    sizeStepper: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 20 },
    sizeBtn: {
      width: 48, height: 48, borderRadius: 24,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: c.border,
    },
    sizeBtnDisabled: { opacity: 0.35 },
    sizeBtnText: { fontFamily: fonts.serif, fontWeight: "700", color: c.textPrimary },
    sizeTrack: { flex: 1, flexDirection: "row", gap: 6 },
    sizeTick: { flex: 1, height: 4, borderRadius: 2, backgroundColor: c.bgSunken },
    sizeTickOn: { backgroundColor: c.gold },
    sizeLabel: { textAlign: "center", marginTop: 12, fontSize: 13, fontWeight: "600", color: c.textMuted },
    modalTitle: { fontFamily: fonts.serif, color: c.textPrimary, fontSize: 23, fontWeight: "700" },
    modalClose: {
      width: 38, height: 38, borderRadius: 19,
      alignItems: "center", justifyContent: "center", backgroundColor: c.bgSurface,
    },
    modalSubtitle: { color: c.textMuted, fontSize: 13, lineHeight: 19, marginTop: 9, marginBottom: 16 },

    soundRow: {
      minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: c.borderSubtle,
    },
    soundRowActive: { backgroundColor: c.tint, borderRadius: 12, paddingHorizontal: 10, borderBottomColor: "transparent" },
    soundLabelGroup: { flexDirection: "row", alignItems: "center", gap: 11 },
    soundIcon: {
      width: 36, height: 36, borderRadius: 18,
      alignItems: "center", justifyContent: "center", backgroundColor: c.bgSurface,
    },
    soundIconActive: { backgroundColor: c.accent },
    soundName: { color: c.textPrimary, fontSize: 14, fontWeight: "600" },
    playingBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, backgroundColor: c.tint },
    playingBadgeText: { color: c.accent, fontSize: 8, fontWeight: "800", letterSpacing: 1 },
    modalButton: {
      marginTop: 18, minHeight: 52, borderRadius: 15, backgroundColor: c.accent,
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    },
    modalButtonText: { color: c.onAccent, fontSize: 14, fontWeight: "800" },

    // ── Gradient picker ──
    gradientGrid: {
      flexDirection: "row", flexWrap: "wrap",
      gap: 12, justifyContent: "space-between", paddingBottom: 6,
    },
    gradientSwatchWrap: { width: "22%", alignItems: "center", gap: 6 },
    gradientSwatch: {
      width: "100%", aspectRatio: 1, borderRadius: 12,
      borderWidth: 1, borderColor: c.border,
    },
    gradientName: { fontSize: 9, color: c.textFaint, textAlign: "center" },

    offscreenCardWrap: { position: "absolute", top: -9999, left: -9999 },

    // ── Caption copied toast ──
    toastWrap: {
      position: "absolute",
      left: 22,
      right: 22,
      bottom: 110,
      alignItems: "center",
    },
    toast: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 14,
      backgroundColor: c.bgElevated,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 6,
      maxWidth: "100%",
    },
    toastText: {
      color: c.textPrimary,
      fontSize: 12,
      fontWeight: "600",
      flexShrink: 1,
    },
  });
}