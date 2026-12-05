"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY, otherTheme, resolveTheme, type Theme } from "@/lib/theme/theme";

function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === "dark" || set === "light") return set;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    stored = null;
  }
  return resolveTheme(stored, window.matchMedia("(prefers-color-scheme: light)").matches);
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "dark" as Theme);
  const next = otherTheme(theme);

  function switchTheme() {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage can be blocked; the theme still switches for this visit.
    }
  }

  return (
    <button type="button" className="pill glass sm" aria-label="Switch light or dark" onClick={switchTheme}>
      {next === "light" ? "Light" : "Dark"}
    </button>
  );
}
