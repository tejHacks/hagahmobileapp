/**
 * Which declaration belongs to which day. Home, the reminder notifications
 * and the home-screen widgets all use this, so they always agree.
 * Days are counted on the phone's local calendar, so the verse changes at
 * local midnight, not at midnight UTC.
 */
import { declarations, type Declaration } from "../data/declarations";

const EPOCH = Date.UTC(2026, 0, 1);
const DAY_MS = 86400000;

/** Days since 1 January 2026, by the local calendar date. */
export function dayNumber(date: Date = new Date()): number {
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH) / DAY_MS);
}

export function declarationForDate(date: Date = new Date()): Declaration {
  const n = declarations.length;
  return declarations[((dayNumber(date) % n) + n) % n];
}

/** "2026-12-02" for a local date. */
export function isoDay(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Parses "2026-12-02" as a local date (noon, safe from daylight saving edges). */
export function parseIsoDay(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

export function addDays(date: Date, n: number): Date {
  const out = new Date(date);
  out.setDate(out.getDate() + n);
  return out;
}

/** Shortens a verse for a notification or widget, ending on a word. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}
