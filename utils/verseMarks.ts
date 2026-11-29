/**
 * Verse marks: a highlight colour, a note and a pin for any Bible verse.
 * Everything lives in AsyncStorage under one key, keyed "Book.chapter.verse".
 * A verse with no colour, no note and no pin is removed.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "hagah_verse_marks";

export type HighlightColor = "gold" | "rose" | "sky" | "lilac";

export const HIGHLIGHT_COLORS: {
  id: HighlightColor;
  label: string;
  /** Background behind black text in light mode. */
  light: string;
  /** Translucent background behind white text in dark mode. */
  dark: string;
  /** Solid swatch for dots and pickers. */
  dot: string;
}[] = [
  { id: "gold", label: "Gold", light: "#FCE9A8", dark: "rgba(226,189,98,0.30)", dot: "#E5C75F" },
  { id: "rose", label: "Rose", light: "#F9CFDC", dark: "rgba(236,130,165,0.30)", dot: "#ECA3BA" },
  { id: "sky", label: "Sky", light: "#CDE2F8", dark: "rgba(110,170,235,0.30)", dot: "#8DB8E6" },
  { id: "lilac", label: "Lilac", light: "#E3D9F6", dark: "rgba(170,140,230,0.32)", dot: "#B9A5E6" },
];

export function highlightBackground(color: HighlightColor | null | undefined, dark: boolean): string | undefined {
  const c = HIGHLIGHT_COLORS.find((h) => h.id === color);
  return c ? (dark ? c.dark : c.light) : undefined;
}

export function highlightDot(color: HighlightColor | null | undefined): string | undefined {
  return HIGHLIGHT_COLORS.find((h) => h.id === color)?.dot;
}

export type VerseMark = {
  book: string;
  chapter: number;
  verse: string;
  /** "John 3:16" */
  ref: string;
  /** Plain verse text, so Pins can show it without opening the database. */
  text: string;
  color: HighlightColor | null;
  note: string | null;
  pinned: boolean;
  updatedAt: string;
};

export type VerseBase = Pick<VerseMark, "book" | "chapter" | "verse" | "ref" | "text">;
export type MarkChange = Partial<Pick<VerseMark, "color" | "note" | "pinned">>;

export const markKey = (book: string, chapter: number, verse: string) => `${book}.${chapter}.${verse}`;

async function readAll(): Promise<Record<string, VerseMark>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, VerseMark>) : {};
  } catch {
    return {};
  }
}

async function writeAll(all: Record<string, VerseMark>) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

function isEmpty(m: VerseMark) {
  return !m.color && !m.note && !m.pinned;
}

/** Every marked verse, most recently changed first. */
export async function getAllMarks(): Promise<VerseMark[]> {
  const all = await readAll();
  return Object.values(all).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Marks for one chapter, keyed by verse number. */
export async function getChapterMarks(book: string, chapter: number): Promise<Record<string, VerseMark>> {
  const all = await readAll();
  const prefix = `${book}.${chapter}.`;
  const out: Record<string, VerseMark> = {};
  for (const [key, mark] of Object.entries(all)) {
    if (key.startsWith(prefix)) out[mark.verse] = mark;
  }
  return out;
}

/** Applies a change to a verse. Returns the saved mark, or null when nothing is left on it. */
export async function updateMark(base: VerseBase, change: MarkChange): Promise<VerseMark | null> {
  const all = await readAll();
  const key = markKey(base.book, base.chapter, base.verse);
  const prev = all[key];
  const note = change.note !== undefined ? (change.note?.trim() ? change.note.trim() : null) : prev?.note ?? null;
  const next: VerseMark = {
    ...base,
    color: change.color !== undefined ? change.color : prev?.color ?? null,
    note,
    pinned: change.pinned !== undefined ? change.pinned : prev?.pinned ?? false,
    updatedAt: new Date().toISOString(),
  };
  if (isEmpty(next)) {
    delete all[key];
    await writeAll(all);
    return null;
  }
  all[key] = next;
  await writeAll(all);
  return next;
}

export async function removeMark(book: string, chapter: number, verse: string): Promise<void> {
  const all = await readAll();
  delete all[markKey(book, chapter, verse)];
  await writeAll(all);
}

