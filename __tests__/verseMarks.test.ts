import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAllMarks, getChapterMarks, removeMark, updateMark } from "../utils/verseMarks";

const john316 = { book: "Jhn", chapter: 3, verse: "16", ref: "John 3:16", text: "For God so loved the world" };
const psalm231 = { book: "Psa", chapter: 23, verse: "1", ref: "Psalms 23:1", text: "The LORD is my shepherd" };

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("verse marks", () => {
  it("saves a highlight and keeps other fields when one changes", async () => {
    await updateMark(john316, { color: "gold" });
    const saved = await updateMark(john316, { note: "  Love first  " });
    expect(saved).toMatchObject({ color: "gold", note: "Love first", pinned: false });
  });

  it("removes a verse once its colour, note and pin are all cleared", async () => {
    await updateMark(john316, { color: "sky", pinned: true });
    await updateMark(john316, { color: null });
    expect(await updateMark(john316, { pinned: false })).toBeNull();
    expect(await getAllMarks()).toHaveLength(0);
  });

  it("treats a blank note as no note", async () => {
    expect(await updateMark(john316, { note: "   " })).toBeNull();
  });

  it("returns only the requested chapter, keyed by verse", async () => {
    await updateMark(john316, { pinned: true });
    await updateMark(psalm231, { color: "rose" });
    const chapter = await getChapterMarks("Psa", 23);
    expect(Object.keys(chapter)).toEqual(["1"]);
    expect(chapter["1"].color).toBe("rose");
  });

  it("removeMark deletes a verse outright", async () => {
    await updateMark(john316, { color: "lilac", note: "x", pinned: true });
    await removeMark("Jhn", 3, "16");
    expect(await getAllMarks()).toHaveLength(0);
  });
});
