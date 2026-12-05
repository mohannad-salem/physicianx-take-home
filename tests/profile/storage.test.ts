import { beforeEach, describe, expect, it } from "vitest";
import {
  PROFILE_KEY,
  STORAGE_PREFIX,
  clearAll,
  emptyProfile,
  hasSavedProfile,
  loadProfile,
  saveProfile,
  setFieldValue,
  type KeyValueStore,
} from "@/lib/profile";
import { readExpected, toProfile } from "./fixture-profile";

function fakeStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    get length() { return data.size; },
    key: (i) => [...data.keys()][i] ?? null,
  };
}

describe("saving (criteria 1, 18, 20)", () => {
  let store: ReturnType<typeof fakeStore>;
  beforeEach(() => { store = fakeStore(); });

  it("with nothing saved, there is no profile (the app opens on the upload screen)", () => {
    expect(loadProfile(store)).toBeNull();
    expect(hasSavedProfile(store)).toBe(false);
  });

  it("an edit saved at once comes back after a refresh", () => {
    const p = setFieldValue(toProfile(readExpected("cv-02-rafael-montes-vega.json")), { group: "eligibility", key: "citizenship" }, "Colombia").profile;
    expect(saveProfile(store, p)).toBe(true);
    expect(hasSavedProfile(store)).toBe(true);
    expect(loadProfile(store)).toEqual(p);
  });

  it("never saves the CV file or text: the saved data is just the profile", () => {
    saveProfile(store, emptyProfile());
    expect([...store.data.keys()]).toEqual([PROFILE_KEY]);
  });

  it("ignores saved data that is broken, or from another version", () => {
    store.setItem(PROFILE_KEY, "{not json");
    expect(loadProfile(store)).toBeNull();
    store.setItem(PROFILE_KEY, JSON.stringify({ version: 99, profile: emptyProfile() }));
    expect(loadProfile(store)).toBeNull();
    store.setItem(PROFILE_KEY, JSON.stringify({ version: 1, profile: { who: {} } }));
    expect(loadProfile(store)).toBeNull();
  });

  it("returns false instead of throwing when the browser refuses to save", () => {
    const full: KeyValueStore = { ...store, setItem: () => { throw new Error("quota"); } };
    expect(saveProfile(full, emptyProfile())).toBe(false);
  });

  it("Start over clears the profile, experience-fit results and dismissals, and nothing else", () => {
    saveProfile(store, emptyProfile());
    store.setItem(`${STORAGE_PREFIX}experience-fit.abc123`, "{}");
    store.setItem(`${STORAGE_PREFIX}experience-fit.dismissed`, "[]");
    store.setItem("theme", "light");
    clearAll(store);
    expect([...store.data.keys()]).toEqual(["theme"]);
    expect(loadProfile(store)).toBeNull();
  });
});
