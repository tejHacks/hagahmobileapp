import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { splitVerseTitle, type BibleVerse } from "../../data/bible";

function Verse({
    vNum,
    verse,
    isSelected,
    handleWordPress,
    handleVerseTap,
    handleVerseLongPress,
    styles,
    fontSize = 18,
    showStrongs = false,
    highlight,
    note,
    onNotePress,
    noteIconColor,
}: {
    vNum: string;
    verse: BibleVerse;
    isSelected: boolean;
    handleWordPress: (code: string) => void;
    handleVerseTap: (v: string) => void;
    handleVerseLongPress: (v: string) => void;
    styles: any;
    fontSize?: number;
    showStrongs?: boolean;
    /** Background colour of the verse's highlight. */
    highlight?: string;
    note?: string | null;
    onNotePress?: (v: string) => void;
    noteIconColor?: string;
}) {
    const { title, body } = splitVerseTitle(verse.words);
    const lineHeight = Math.round(fontSize * 1.72);
    const tap = () => handleVerseTap(vNum);
    const longPress = () => handleVerseLongPress(vNum);

    return (
        <View>
            {title && <Text style={[styles.psalmTitle, { fontSize: fontSize - 3 }]}>{title}</Text>}
            <Text
                style={[
                    styles.verseBlock,
                    { fontSize, lineHeight },
                    highlight ? [styles.verseHighlight, { backgroundColor: highlight }] : null,
                    isSelected && (highlight ? styles.verseSelectedOutline : styles.verseSelected),
                ]}
                onPress={tap}
                onLongPress={longPress}
                suppressHighlighting
            >
                <Text
                    style={[styles.verseNum, { fontSize: Math.max(11, fontSize * 0.62) }]}
                    onPress={tap}
                    onLongPress={longPress}
                    suppressHighlighting
                >
                    {vNum}{"\u00A0\u00A0"}
                </Text>
                {body.map((w, idx) => {
                    const code = showStrongs && w.s && w.s.length > 0 ? w.s[0] : null;
                    // The space sits outside the word so each underline stops at its word.
                    return (
                        <React.Fragment key={idx}>
                            <Text
                                style={[w.i && styles.italicWord, code && styles.strongsWord]}
                                onPress={code ? () => handleWordPress(code) : tap}
                                onLongPress={longPress}
                                suppressHighlighting={!code}
                            >
                                {w.t}
                            </Text>
                            {idx < body.length - 1 ? " " : ""}
                        </React.Fragment>
                    );
                })}
            </Text>
            {note ? (
                <Pressable
                    onPress={() => onNotePress?.(vNum)}
                    style={({ pressed }) => [styles.noteChip, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Your note on verse ${vNum}: ${note}`}
                >
                    <Ionicons name="create-outline" size={15} color={noteIconColor} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                        <Text style={styles.noteChipLabel}>YOUR NOTE</Text>
                        <Text style={styles.noteChipText} numberOfLines={3}>{note}</Text>
                    </View>
                </Pressable>
            ) : null}
        </View>
    );
}

export default React.memo(Verse, (prev, next) => (
    prev.vNum === next.vNum &&
    prev.isSelected === next.isSelected &&
    prev.fontSize === next.fontSize &&
    prev.showStrongs === next.showStrongs &&
    prev.highlight === next.highlight &&
    prev.note === next.note &&
    prev.onNotePress === next.onNotePress &&
    prev.styles === next.styles &&
    prev.verse === next.verse &&
    prev.handleWordPress === next.handleWordPress &&
    prev.handleVerseTap === next.handleVerseTap &&
    prev.handleVerseLongPress === next.handleVerseLongPress
));
