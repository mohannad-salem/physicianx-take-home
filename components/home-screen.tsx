"use client";

import { useReducer, useState, useSyncExternalStore } from "react";
import { loadProfile, saveProfile, type Profile } from "@/lib/profile";
import { ReviewScreen } from "./review-screen";
import { UploadScreen } from "./upload-screen";

const noop = () => () => {};

/** Criterion 1: a saved profile opens the review screen; otherwise the upload screen. */
export function HomeScreen() {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  // A profile just read from a CV; held here too so the review opens even if the browser refused to save it.
  const [fresh, setFresh] = useState<Profile | null>(null);
  if (!hydrated) return null;

  const saved = fresh ?? loadProfile(localStorage);
  if (!saved) {
    return (
      <UploadScreen
        onRead={(profile, seconds) => {
          const withTime = { ...profile, flags: { ...profile.flags, readSeconds: seconds } };
          saveProfile(localStorage, withTime);
          setFresh(withTime);
        }}
      />
    );
  }
  return (
    <ReviewScreen
      key="saved"
      initialProfile={saved}
      onStartOver={() => {
        setFresh(null);
        refresh();
      }}
    />
  );
}
