/**
 * Reading plans. Each plan is an ordered list of chapters split evenly over
 * its days, so a day's readings are worked out rather than typed by hand.
 */
import booksMeta from "../assets/bible/books.json";

type BookMeta = { id: string; name: string; chapters: number };
const BOOKS = booksMeta as BookMeta[];

export type PlanChapter = { book: string; chapter: number };

export type ReadingPlan = {
  id: string;
  title: string;
  description: string;
  days: number;
  /** Book ids in reading order. */
  books: string[];
};

const range = (from: string, to: string) => {
  const a = BOOKS.findIndex((b) => b.id === from);
  const b = BOOKS.findIndex((x) => x.id === to);
  return BOOKS.slice(a, b + 1).map((x) => x.id);
};

export const readingPlans: ReadingPlan[] = [
  {
    id: "psalms-30",
    title: "Psalms in 30 Days",
    description: "Pray and sing through all 150 psalms in a month.",
    days: 30,
    books: ["Psa"],
  },
  {
    id: "proverbs-31",
    title: "Proverbs in 31 Days",
    description: "One chapter of wisdom for each day of the month.",
    days: 31,
    books: ["Pro"],
  },
  {
    id: "gospels-30",
    title: "The Gospels in 30 Days",
    description: "Walk with Jesus through Matthew, Mark, Luke and John.",
    days: 30,
    books: ["Mat", "Mar", "Luk", "Jhn"],
  },
  {
    id: "paul-30",
    title: "Letters of Paul in 30 Days",
    description: "Romans to Philemon: the faith explained, letter by letter.",
    days: 30,
    books: range("Rom", "Phm"),
  },
  {
    id: "nt-90",
    title: "New Testament in 90 Days",
    description: "From Matthew to Revelation in three months.",
    days: 90,
    books: range("Mat", "Rev"),
  },
  {
    id: "bible-365",
    title: "The Bible in a Year",
    description: "Genesis to Revelation, about three chapters a day.",
    days: 365,
    books: range("Gen", "Rev"),
  },
];

export function getPlan(id: string | null | undefined): ReadingPlan | undefined {
  return readingPlans.find((p) => p.id === id);
}

export function bookName(id: string): string {
  return BOOKS.find((b) => b.id === id)?.name ?? id;
}

export const chapterKey = (c: PlanChapter) => `${c.book}.${c.chapter}`;

function planChapters(plan: ReadingPlan): PlanChapter[] {
  const out: PlanChapter[] = [];
  for (const id of plan.books) {
    const meta = BOOKS.find((b) => b.id === id);
    if (!meta) continue;
    for (let c = 1; c <= meta.chapters; c++) out.push({ book: id, chapter: c });
  }
  return out;
}

const scheduleCache = new Map<string, PlanChapter[][]>();

/** The plan's readings, one array of chapters per day, spread as evenly as possible. */
export function planSchedule(plan: ReadingPlan): PlanChapter[][] {
  const cached = scheduleCache.get(plan.id);
  if (cached) return cached;
  const all = planChapters(plan);
  const days: PlanChapter[][] = [];
  for (let d = 0; d < plan.days; d++) {
    const from = Math.floor((d * all.length) / plan.days);
    const to = Math.floor(((d + 1) * all.length) / plan.days);
    days.push(all.slice(from, to));
  }
  scheduleCache.set(plan.id, days);
  return days;
}

export function totalChapters(plan: ReadingPlan): number {
  return planSchedule(plan).reduce((n, d) => n + d.length, 0);
}

/** "Psalms 1-5", or "Mark 16, Luke 1-2" when a day crosses books. */
export function dayLabel(day: PlanChapter[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < day.length) {
    let j = i;
    while (j + 1 < day.length && day[j + 1].book === day[i].book) j++;
    const name = bookName(day[i].book);
    parts.push(i === j ? `${name} ${day[i].chapter}` : `${name} ${day[i].chapter}-${day[j].chapter}`);
    i = j + 1;
  }
  return parts.join(", ");
}

/** Average chapters a day, for plan cards ("about 3 chapters a day"). */
export function chaptersPerDay(plan: ReadingPlan): number {
  return Math.round((totalChapters(plan) / plan.days) * 10) / 10;
}
