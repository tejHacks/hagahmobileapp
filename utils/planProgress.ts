/**
 * Reading plan progress. Plans are self-paced: "today" is the first day that
 * still has unread chapters, so missing a day never puts the reader behind.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { chapterKey, getPlan, planSchedule, type PlanChapter, type ReadingPlan } from "../data/readingPlans";
import { markToday } from "./streak";

const KEY = "hagah_reading_plans";

export type PlanProgress = { startedAt: string; read: string[]; finishedAt?: string };
export type PlansState = { active: string | null; plans: Record<string, PlanProgress> };

const EMPTY: PlansState = { active: null, plans: {} };

async function load(): Promise<PlansState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as PlansState;
    return { active: parsed.active ?? null, plans: parsed.plans ?? {} };
  } catch {
    return EMPTY;
  }
}

type Listener = (s: PlansState) => void;
const listeners = new Set<Listener>();

// One write at a time, so quick taps never overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function update(change: (s: PlansState) => PlansState | null): Promise<PlansState> {
  const run = queue.then(async () => {
    const current = await load();
    const next = change(current);
    if (!next) return current;
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    listeners.forEach((l) => l(next));
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}

export function getPlansState(): Promise<PlansState> {
  return load();
}

/** Start (or switch to) a plan. Progress on a plan is kept if it was started before. */
export function startPlan(id: string, opts: { restart?: boolean } = {}) {
  return update((s) => {
    const prev = s.plans[id];
    const fresh: PlanProgress = { startedAt: new Date().toISOString(), read: [] };
    return { active: id, plans: { ...s.plans, [id]: opts.restart || !prev ? fresh : prev } };
  });
}

export function stopPlan() {
  return update((s) => ({ ...s, active: null }));
}

function withChapter(plan: ReadingPlan, p: PlanProgress, key: string, read: boolean): PlanProgress {
  const set = new Set(p.read);
  if (read) set.add(key);
  else set.delete(key);
  const next: PlanProgress = { ...p, read: [...set] };
  const done = planSchedule(plan).every((day) => day.every((c) => set.has(chapterKey(c))));
  if (done && !p.finishedAt) next.finishedAt = new Date().toISOString();
  if (!done) delete next.finishedAt;
  return next;
}

/** Tick a chapter on or off in a plan. Ticking counts towards the streak. */
export async function setChapterRead(planId: string, chapter: PlanChapter, read: boolean) {
  const plan = getPlan(planId);
  if (!plan) return;
  await update((s) => {
    const p = s.plans[planId];
    if (!p) return null;
    return { ...s, plans: { ...s.plans, [planId]: withChapter(plan, p, chapterKey(chapter), read) } };
  });
  if (read) void markToday();
}

/** Called by the reader after a chapter has been open a while: ticks it in the active plan if it belongs there. */
export function markChapterReadInActivePlan(book: string, chapter: number) {
  const key = `${book}.${chapter}`;
  return update((s) => {
    const plan = getPlan(s.active);
    const p = s.active ? s.plans[s.active] : undefined;
    if (!plan || !p || p.read.includes(key)) return null;
    const inPlan = planSchedule(plan).some((day) => day.some((c) => chapterKey(c) === key));
    if (!inPlan) return null;
    return { ...s, plans: { ...s.plans, [plan.id]: withChapter(plan, p, key, true) } };
  });
}

/** Where the reader is in a plan. */
export function planStatus(plan: ReadingPlan, p: PlanProgress | undefined) {
  const schedule = planSchedule(plan);
  const read = new Set(p?.read ?? []);
  const dayDone = schedule.map((day) => day.every((c) => read.has(chapterKey(c))));
  const firstOpen = dayDone.indexOf(false);
  const total = schedule.reduce((n, d) => n + d.length, 0);
  const readCount = schedule.reduce((n, d) => n + d.filter((c) => read.has(chapterKey(c))).length, 0);
  return {
    schedule,
    read,
    dayDone,
    /** Index of today's reading, or -1 when the plan is finished. */
    today: firstOpen,
    finished: firstOpen === -1,
    daysDone: dayDone.filter(Boolean).length,
    percent: total ? Math.round((readCount / total) * 100) : 0,
  };
}

/** Live plan state for screens. */
export function usePlans() {
  const [state, setState] = useState<PlansState | null>(null);

  const reload = useCallback(() => {
    load().then(setState);
  }, []);

  useEffect(() => {
    let alive = true;
    load().then((s) => alive && setState(s));
    const l: Listener = (s) => setState(s);
    listeners.add(l);
    return () => {
      alive = false;
      listeners.delete(l);
    };
  }, []);

  return { state, reload };
}
