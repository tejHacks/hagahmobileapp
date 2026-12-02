import AsyncStorage from "@react-native-async-storage/async-storage";
import { dayLabel, getPlan, planSchedule, readingPlans, totalChapters } from "../data/readingPlans";
import { getPlansState, markChapterReadInActivePlan, planStatus, setChapterRead, startPlan, stopPlan } from "../utils/planProgress";

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("plan schedules", () => {
  it("cover every chapter exactly once, in order, with no empty days", () => {
    for (const plan of readingPlans) {
      const days = planSchedule(plan);
      expect(days).toHaveLength(plan.days);
      expect(days.every((d) => d.length > 0)).toBe(true);
      const keys = days.flat().map((c) => `${c.book}.${c.chapter}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("has the right sizes", () => {
    expect(totalChapters(getPlan("psalms-30")!)).toBe(150);
    expect(totalChapters(getPlan("proverbs-31")!)).toBe(31);
    expect(totalChapters(getPlan("gospels-30")!)).toBe(89);
    expect(totalChapters(getPlan("nt-90")!)).toBe(260);
    expect(totalChapters(getPlan("bible-365")!)).toBe(1189);
  });

  it("labels a day's reading", () => {
    expect(dayLabel(planSchedule(getPlan("psalms-30")!)[0])).toBe("Psalms 1-5");
    expect(dayLabel([{ book: "Mar", chapter: 16 }, { book: "Luk", chapter: 1 }, { book: "Luk", chapter: 2 }])).toBe("Mark 16, Luke 1-2");
  });
});

describe("plan progress", () => {
  it("starts on day one and moves on once a day is read", async () => {
    await startPlan("proverbs-31");
    let s = await getPlansState();
    const plan = getPlan("proverbs-31")!;
    expect(planStatus(plan, s.plans[plan.id]).today).toBe(0);

    await setChapterRead(plan.id, { book: "Pro", chapter: 1 }, true);
    s = await getPlansState();
    expect(planStatus(plan, s.plans[plan.id])).toMatchObject({ today: 1, daysDone: 1 });
  });

  it("only ticks chapters that belong to the active plan", async () => {
    await startPlan("psalms-30");
    await markChapterReadInActivePlan("Jhn", 3);
    await markChapterReadInActivePlan("Psa", 23);
    const s = await getPlansState();
    expect(s.plans["psalms-30"].read).toEqual(["Psa.23"]);
  });

  it("does nothing when no plan is active", async () => {
    await startPlan("psalms-30");
    await stopPlan();
    await markChapterReadInActivePlan("Psa", 1);
    expect((await getPlansState()).plans["psalms-30"].read).toEqual([]);
  });

  it("marks a plan finished when every chapter is read, and keeps progress when switching", async () => {
    const plan = getPlan("proverbs-31")!;
    await startPlan(plan.id);
    await Promise.all(Array.from({ length: 31 }, (_, i) => setChapterRead(plan.id, { book: "Pro", chapter: i + 1 }, true)));
    let s = await getPlansState();
    expect(s.plans[plan.id].finishedAt).toBeTruthy();
    expect(planStatus(plan, s.plans[plan.id]).finished).toBe(true);

    await startPlan("psalms-30");
    await startPlan(plan.id);
    s = await getPlansState();
    expect(s.plans[plan.id].read).toHaveLength(31);

    await startPlan(plan.id, { restart: true });
    s = await getPlansState();
    expect(s.plans[plan.id].read).toHaveLength(0);
  });
});
