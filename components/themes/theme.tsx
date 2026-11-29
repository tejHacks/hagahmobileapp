/**
 * HAGAH DESIGN SYSTEM
 *
 * Two looks only: Light (pure white, black ink, gold) and Dark (near-black,
 * white ink, gold). By default Hagah follows the phone's appearance; the user can
 * pin Light or Dark in Settings. Every screen reads the same semantic tokens.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Platform, useColorScheme } from "react-native";

/** The user's choice. "system" follows the phone. */
export type ThemeName = "system" | "light" | "dark";
export type Scheme = "light" | "dark";

export interface ThemeColors {
  // Surfaces
  bgBase: string;
  bgElevated: string;
  bgSurface: string;
  bgSunken: string;
  /** Kept for older components; flat (no gradients). */
  gradientFrom: string;
  gradientTo: string;

  // Brand
  accent: string;
  onAccent: string;
  /** Warm highlight for streaks and small ornaments. */
  gold: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  textDisabled: string;

  // Borders
  border: string;
  borderSubtle: string;
  borderStrong: string;

  overlay: string;

  tint: string;
  tintActive: string;

  // Navigation
  navBackground: string;
  navBorder: string;
  navBorderStrong: string;
  navActive: string;
  navButton: string;
  navShadow: string;
}

export interface Theme {
  name: ThemeName;
  scheme: Scheme;
  label: string;
  description: string;
  colors: ThemeColors;
}

const light: ThemeColors = {
  bgBase: "#FFFFFF",
  bgElevated: "#FFFFFF",
  bgSurface: "#F5F5F6",
  bgSunken: "#EFEFF1",
  gradientFrom: "#FFFFFF",
  gradientTo: "#FFFFFF",

  accent: "#111111",
  onAccent: "#FFFFFF",
  gold: "#8A6516",

  textPrimary: "#111111",
  textSecondary: "#2C2C2E",
  textMuted: "#5F5F64",
  textFaint: "#8E8E93",
  textDisabled: "#C7C7CC",

  border: "rgba(0,0,0,0.12)",
  borderSubtle: "rgba(0,0,0,0.08)",
  borderStrong: "rgba(0,0,0,0.24)",

  overlay: "rgba(0,0,0,0.5)",

  tint: "rgba(0,0,0,0.045)",
  tintActive: "#111111",

  navBackground: "#FFFFFF",
  navBorder: "rgba(0,0,0,0.08)",
  navBorderStrong: "rgba(0,0,0,0.2)",
  navActive: "rgba(0,0,0,0.06)",
  navButton: "#F2F2F4",
  navShadow: "#000000",
};

const dark: ThemeColors = {
  bgBase: "#0A0A0B",
  bgElevated: "#151517",
  bgSurface: "#1C1C1F",
  bgSunken: "#060607",
  gradientFrom: "#0A0A0B",
  gradientTo: "#0A0A0B",

  accent: "#F5F5F5",
  onAccent: "#0A0A0B",
  gold: "#E2BD62",

  textPrimary: "#F5F5F5",
  textSecondary: "#D8D8DC",
  textMuted: "#A1A1A6",
  textFaint: "#76767C",
  textDisabled: "#3F3F44",

  border: "rgba(255,255,255,0.12)",
  borderSubtle: "rgba(255,255,255,0.07)",
  borderStrong: "rgba(255,255,255,0.24)",

  overlay: "rgba(0,0,0,0.72)",

  tint: "rgba(255,255,255,0.06)",
  tintActive: "#F5F5F5",

  navBackground: "#161618",
  navBorder: "rgba(255,255,255,0.08)",
  navBorderStrong: "rgba(255,255,255,0.2)",
  navActive: "rgba(255,255,255,0.09)",
  navButton: "#202023",
  navShadow: "#000000",
};

export const palettes: Record<Scheme, ThemeColors> = { light, dark };

/** One entry per choice in Settings. "system" previews the light palette. */
export const themes: Record<ThemeName, Theme> = {
  system: { name: "system", scheme: "light", label: "Match phone", description: "Light by day, dark by night, like your phone.", colors: light },
  light: { name: "light", scheme: "light", label: "Light", description: "Clean white with black ink.", colors: light },
  dark: { name: "dark", scheme: "dark", label: "Dark", description: "Quiet and easy on the eyes at night.", colors: dark },
};

export const themeOrder: ThemeName[] = ["system", "light", "dark"];

const STORAGE_KEY = "hagah_theme";

interface ThemeContextValue {
  /** The user's choice (system, light or dark). */
  themeName: ThemeName;
  /** The theme in use right now, with the system choice resolved. */
  theme: Theme;
  setThemeName: (name: ThemeName) => void;
  isLoaded: boolean;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function resolveScheme(choice: ThemeName, phone: string | null | undefined): Scheme {
  if (choice === "light" || choice === "dark") return choice;
  return phone === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const phone = useColorScheme();
  const [themeName, setThemeNameState] = useState<ThemeName>("system");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (!mounted) return;
        if (saved === "system" || saved === "light" || saved === "dark") {
          setThemeNameState(saved);
        } else if (saved) {
          // Older versions had six colour themes; everyone moves to "Match phone".
          await AsyncStorage.setItem(STORAGE_KEY, "system");
        }
      } catch (error) {
        console.warn("Hagah theme load error:", error);
      } finally {
        if (mounted) setIsLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeName = (name: ThemeName) => {
    setThemeNameState(name);
    AsyncStorage.setItem(STORAGE_KEY, name).catch((error) => console.warn("Hagah theme save error:", error));
  };

  const scheme = resolveScheme(themeName, phone);
  const value = useMemo<ThemeContextValue>(
    () => ({
      themeName,
      theme: { ...themes[scheme], name: themeName, colors: palettes[scheme] },
      setThemeName,
      isLoaded,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [themeName, scheme, isLoaded],
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
}

/** Type families. Scripture and titles are set in a serif, everything else in the system face. */
export const fonts = {
  serif: Platform.select({ ios: "Georgia", default: "serif" }) as string,
};
