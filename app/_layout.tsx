import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { ThemeProvider } from "../components/themes/theme";
import { onReminderTapped, refreshReminders } from "../utils/notifications";
import { updateVerseWidget } from "../utils/widget";

export default function RootLayout() {
  // No redirect logic needed here: index.tsx checks AsyncStorage's
  // "hagah_onboarded" flag on mount and replaces itself with /home/home
  // if the user has already been onboarded.
  const router = useRouter();

  useEffect(() => {
    // Keep two weeks of daily-verse reminders scheduled.
    void refreshReminders();
    // Keep the home-screen widget on today's verse.
    updateVerseWidget();
    // Tapping a reminder opens Home on that day's declaration.
    return onReminderTapped((date) => router.push({ pathname: "/home/home", params: { date } }));
  }, [router]);

  return (
    <ThemeProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}
