"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ExperienceFitResponse, ExperienceFitSuccess, FitAdjustment } from "../ai/contract";
import { applyAiChange, changeIsApplied, type Profile } from "../profile";
import { experienceBullets, fingerprint } from "./fingerprint";
import { changeKey, loadDismissed, loadFit, saveDismissed, saveFit } from "./storage";

// What the AI thinks about the physician's experience (D-018). lib/profile/ keeps only what the
// physician says; this hook keeps the fingerprint, the wait, the route call, "Updating…", the
// saved result and the dismissed adjustments.

/** How long the bullets must stay unchanged before a re-run (criterion 33). */
export const DEBOUNCE_MS = 1000;

/**
 * idle: no experience bullets, nothing to ask.
 * updating: a call is waiting or running (the AI line says "Updating…").
 * ready: `result` matches the bullets.
 * unavailable: the call failed or there is no key (the AI line says "Experience fit unavailable").
 */
export type FitStatus = "idle" | "updating" | "ready" | "unavailable";

export interface UseExperienceFitOptions {
  debounceMs?: number;
  fetchImpl?: typeof fetch;
}

export interface ExperienceFit {
  status: FitStatus;
  /** The result for the current bullets, or the last good one while "updating". Null until there is one, and null when "unavailable". */
  result: ExperienceFitSuccess | null;
  /** Adjustments still worth showing: not dismissed and not already in the profile. */
  adjustments: FitAdjustment[];
  accept(adjustment: FitAdjustment): void;
  dismiss(adjustment: FitAdjustment): void;
}

async function callRoute(bullets: string[], fetchImpl: typeof fetch, signal: AbortSignal): Promise<ExperienceFitSuccess | null> {
  try {
    const res = await fetchImpl("/api/experience-fit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bullets }),
      signal,
    });
    const body = (await res.json()) as ExperienceFitResponse;
    return body && body.ok === true ? body : null;
  } catch {
    return null;
  }
}

export function useExperienceFit(
  profile: Profile | null,
  onProfileChange: (next: Profile) => void,
  options: UseExperienceFitOptions = {},
): ExperienceFit {
  const debounceMs = options.debounceMs ?? DEBOUNCE_MS;
  const fetchImpl = options.fetchImpl;

  const bullets = useMemo(() => (profile ? experienceBullets(profile) : []), [profile]);
  const fp = useMemo(() => fingerprint(bullets), [bullets]);
  const hasProfile = profile !== null;

  const [result, setResult] = useState<ExperienceFitSuccess | null>(null);
  // The outcome of the last call or cache hit, and the fingerprint it was for.
  const [settled, setSettled] = useState<{ fp: string; ok: boolean } | null>(null);
  const [dismissed, setDismissed] = useState<string[]>(() =>
    typeof localStorage === "undefined" ? [] : loadDismissed(localStorage),
  );
  const hasRun = useRef(false); // false until the first call, which starts without waiting

  const profileRef = useRef(profile);
  const dismissedRef = useRef(dismissed);
  useEffect(() => {
    profileRef.current = profile;
    dismissedRef.current = dismissed;
  });

  useEffect(() => {
    if (!hasProfile || bullets.length === 0) return;
    const controller = new AbortController();
    // The saved result is looked at inside the timer too, so identical text never calls the route.
    const wait = hasRun.current ? debounceMs : 0;
    const timer = setTimeout(async () => {
      const stored = loadFit(localStorage);
      if (stored && stored.fingerprint === fp) {
        hasRun.current = true;
        setResult(stored.result);
        setSettled({ fp, ok: true });
        return;
      }
      const f = fetchImpl ?? globalThis.fetch.bind(globalThis);
      const got = await callRoute(bullets, f, controller.signal);
      if (controller.signal.aborted) return;
      hasRun.current = true;
      if (got) {
        saveFit(localStorage, { fingerprint: fp, result: got });
        setResult(got);
        setSettled({ fp, ok: true });
      } else {
        setSettled({ fp, ok: false });
      }
    }, wait);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [hasProfile, bullets, fp, debounceMs, fetchImpl]);

  const status: FitStatus =
    bullets.length === 0 ? "idle" : settled?.fp !== fp ? "updating" : settled.ok ? "ready" : "unavailable";

  const dismissChange = useCallback((change: FitAdjustment["change"]) => {
    const key = changeKey(change);
    if (dismissedRef.current.includes(key)) return;
    const next = [...dismissedRef.current, key];
    dismissedRef.current = next;
    setDismissed(next);
    saveDismissed(localStorage, next);
  }, []);

  const accept = useCallback(
    (adjustment: FitAdjustment) => {
      const current = profileRef.current;
      if (!current || changeIsApplied(current, adjustment.change)) return; // a double tap applies once
      const next = applyAiChange(current, adjustment.change);
      profileRef.current = next;
      onProfileChange(next);
    },
    [onProfileChange],
  );

  const shown = status === "unavailable" ? null : result;
  const adjustments = useMemo(() => {
    if (!shown) return [];
    return shown.adjustments.filter(
      (a) => !dismissed.includes(changeKey(a.change)) && !(profile && changeIsApplied(profile, a.change)),
    );
  }, [shown, dismissed, profile]);

  return { status, result: shown, adjustments, accept, dismiss: (a) => dismissChange(a.change) };
}
