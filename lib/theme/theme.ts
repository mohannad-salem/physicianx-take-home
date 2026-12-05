export type Theme = "dark" | "light";

export const THEME_KEY = "theme";

/** Dark is the default; light follows a system that asks for it (docs/design.md). */
export function resolveTheme(stored: string | null, systemPrefersLight: boolean): Theme {
  if (stored === "dark" || stored === "light") return stored;
  return systemPrefersLight ? "light" : "dark";
}

export function otherTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/** Runs before first paint so the page never flashes the wrong theme. */
export const themeInitScript = `(function(){try{var s=localStorage.getItem("${THEME_KEY}");var t=(s==="dark"||s==="light")?s:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="dark";}})();`;
