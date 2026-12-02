import { declarations } from "../data/declarations";
import { addDays, dayNumber, declarationForDate, isoDay, parseIsoDay, shorten } from "../utils/daily";

jest.mock("expo-notifications", () => ({}));
// eslint-disable-next-line import/first
import { reminderContent } from "../utils/notifications";

const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe("daily declaration", () => {
  it("counts days on the local calendar", () => {
    expect(dayNumber(local(2026, 1, 1, 0))).toBe(0);
    expect(dayNumber(local(2026, 1, 1, 23))).toBe(0);
    expect(dayNumber(local(2026, 1, 2, 0))).toBe(1);
    expect(dayNumber(local(2026, 12, 2))).toBe(335);
  });

  it("changes at local midnight, not before", () => {
    expect(declarationForDate(local(2026, 6, 10, 23))).toBe(declarationForDate(local(2026, 6, 10, 0)));
    expect(declarationForDate(local(2026, 6, 11, 0))).not.toBe(declarationForDate(local(2026, 6, 10, 23)));
  });

  it("walks the list in order and wraps around", () => {
    const start = local(2026, 1, 1);
    expect(declarationForDate(start)).toBe(declarations[0]);
    expect(declarationForDate(addDays(start, 1))).toBe(declarations[1]);
    expect(declarationForDate(addDays(start, declarations.length))).toBe(declarations[0]);
  });

  it("yesterday is the previous entry, not the next one", () => {
    const today = local(2026, 3, 15);
    const i = declarations.indexOf(declarationForDate(today));
    expect(declarationForDate(addDays(today, -1))).toBe(declarations[i - 1]);
  });

  it("reads and writes plain dates", () => {
    expect(isoDay(local(2026, 12, 2))).toBe("2026-12-02");
    expect(isoDay(parseIsoDay("2026-03-09")!)).toBe("2026-03-09");
    expect(parseIsoDay("not a date")).toBeNull();
  });

  it("shortens long verses on a word boundary", () => {
    expect(shorten("short", 20)).toBe("short");
    const s = shorten("For God so loved the world, that he gave his only begotten Son", 30);
    expect(s.length).toBeLessThanOrEqual(30);
    expect(s.endsWith("…")).toBe(true);
    expect(s).not.toMatch(/\s…$/);
  });
});

describe("reminder text", () => {
  it("carries the day's reference and verse", () => {
    const day = local(2026, 12, 2);
    const d = declarationForDate(day);
    const c = reminderContent("morning", day);
    expect(c.title).toBe(`Morning word · ${d.ref}`);
    expect(d.scripture.startsWith(c.body.replace(/…$/, ""))).toBe(true);
    expect(c.body.length).toBeLessThanOrEqual(178);
  });

  it("differs from one day to the next", () => {
    expect(reminderContent("evening", local(2026, 5, 1)).title).not.toBe(reminderContent("evening", local(2026, 5, 2)).title);
  });
});
