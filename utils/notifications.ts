import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { addDays, declarationForDate, isoDay, shorten } from "./daily";

let Notifications: typeof import("expo-notifications") | null = null;
let _handlerSet = false;
async function getNotifications() {
  if (!Notifications) {
    // dynamic import to avoid running expo-notifications module-level
    // side-effects during app route scanning (Expo Go can error on auto
    // registration). Import only when notifications are actually used.
    Notifications = await import("expo-notifications");
  }
  if (!_handlerSet) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    _handlerSet = true;
  }
  return Notifications;
}

export type ScheduledPeriod = {
  period: "morning" | "afternoon" | "evening";
  hour: number;   // 24-hr format
  minute: number;
};

const PERIOD_TITLES: Record<ScheduledPeriod["period"], string> = {
  morning: "Morning word",
  afternoon: "Midday word",
  evening: "Evening word",
};

/** How far ahead reminders are scheduled. iOS keeps at most 64, so 14 days × 3 = 42 fits. */
const DAYS_AHEAD = 14;

/** The chosen reminder times, saved so the schedule can be rebuilt even after it runs out. */
const PERIODS_KEY = "hagah_reminder_periods";
/** Set by Settings when reminders are switched on or off. */
const ENABLED_KEY = "hagah_notifs_on";

/** The reminder for one period on one day: that day's verse, so each day reads differently. */
export function reminderContent(period: ScheduledPeriod["period"], date: Date) {
  const d = declarationForDate(date);
  return {
    title: `${PERIOD_TITLES[period]} · ${d.ref}`,
    body: shorten(d.scripture, 178),
  };
}

export async function requestNotificationPermission(): Promise<boolean> {
  const N = await getNotifications();
  if (Platform.OS === "android") {
    await N.setNotificationChannelAsync("hagah-declarations", {
      name: "Daily Declarations",
      importance: N.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  const { status: existing } = await N.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await N.requestPermissionsAsync();
  return status === "granted";
}

/**
 * Schedules each day's reminders individually for the next two weeks, so every
 * notification carries that day's verse. A repeating trigger could only ever
 * show the same text. The app tops the schedule up each time it opens.
 */
export async function scheduleDeclarationsForPeriods(
  periods: ScheduledPeriod[],
  opts: { askPermission?: boolean } = { askPermission: true },
): Promise<string[]> {
  try {
    const N = await getNotifications();
    const granted = opts.askPermission
      ? await requestNotificationPermission()
      : (await N.getPermissionsAsync()).status === "granted";
    if (!granted) return [];
    await cancelAllDeclarations();
    await AsyncStorage.setItem(PERIODS_KEY, JSON.stringify(periods)).catch(() => { });

    const now = new Date();
    const ids: string[] = [];
    for (let day = 0; day < DAYS_AHEAD; day++) {
      for (const slot of periods) {
        const when = addDays(now, day);
        when.setHours(slot.hour, slot.minute, 0, 0);
        if (when.getTime() <= now.getTime() + 30000) continue; // already passed today
        const content = reminderContent(slot.period, when);
        const id = await N.scheduleNotificationAsync({
          content: {
            ...content,
            sound: true,
            data: { period: slot.period, hour: slot.hour, minute: slot.minute, date: isoDay(when) },
          },
          trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: when, channelId: "hagah-declarations" },
        });
        ids.push(id);
      }
    }
    return ids;
  } catch (e) {
    console.error("Failed to schedule notifications:", e);
    return [];
  }
}

/**
 * Called when the app opens: if reminders are on, schedule the next two weeks
 * again from the times already chosen, so they never run out.
 */
export async function refreshReminders(): Promise<void> {
  try {
    if ((await AsyncStorage.getItem(ENABLED_KEY)) !== "true") return;
    const raw = await AsyncStorage.getItem(PERIODS_KEY);
    let periods = raw ? (JSON.parse(raw) as ScheduledPeriod[]) : [];
    if (periods.length === 0) {
      // Older versions saved no times, only repeating reminders: read the times from those.
      const N = await getNotifications();
      const byPeriod = new Map<string, ScheduledPeriod>();
      for (const n of await N.getAllScheduledNotificationsAsync()) {
        const data = n.content.data as Partial<ScheduledPeriod> | undefined;
        if (data?.period && typeof data.hour === "number" && typeof data.minute === "number") {
          byPeriod.set(data.period, { period: data.period, hour: data.hour, minute: data.minute });
        }
      }
      periods = [...byPeriod.values()];
    }
    if (periods.length === 0) return;
    await scheduleDeclarationsForPeriods(periods, { askPermission: false });
  } catch (e) {
    console.warn("Hagah reminder refresh error:", e);
  }
}

/**
 * Calls `open` with the day ("2026-12-02") of a reminder the user taps,
 * including the one that launched the app. Returns a cleanup function.
 */
export function onReminderTapped(open: (date: string) => void): () => void {
  let sub: { remove: () => void } | null = null;
  let cancelled = false;
  (async () => {
    const N = await getNotifications();
    if (cancelled) return;
    const handle = (r: { notification: { request: { content: { data?: unknown } } } } | null) => {
      const date = (r?.notification.request.content.data as { date?: unknown } | undefined)?.date;
      if (typeof date === "string") open(date);
    };
    handle(await N.getLastNotificationResponseAsync());
    if (cancelled) return;
    sub = N.addNotificationResponseReceivedListener(handle);
  })().catch(() => { });
  return () => {
    cancelled = true;
    sub?.remove();
  };
}

export async function cancelAllDeclarations(): Promise<void> {
  const N = await getNotifications();
  await N.cancelAllScheduledNotificationsAsync();
}

export async function getScheduledNotifications() {
  const N = await getNotifications();
  return await N.getAllScheduledNotificationsAsync();
}
