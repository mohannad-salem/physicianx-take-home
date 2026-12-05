"use client";

import { useReducer, useSyncExternalStore } from "react";
import { loadProfile } from "@/lib/profile";
import { ReviewScreen } from "./review-screen";
import { UploadScreen } from "./upload-screen";

const noop = () => () => {};

/** Criterion 1: a saved profile opens the review screen; otherwise the upload screen. */
export function HomeScreen() {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  if (!hydrated) return null;

  const saved = loadProfile(localStorage);
  if (!saved) return <UploadScreen />;
  return <ReviewScreen key="saved" initialProfile={saved} onStartOver={refresh} />;
}
