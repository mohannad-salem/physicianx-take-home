import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import type { ExperienceFitSuccess, FitAdjustment } from "@/lib/ai/contract";
import { clearAll, type Profile } from "@/lib/profile";
import { experienceRoles, fingerprint, useExperienceFit, DISMISSED_KEY, FIT_KEY } from "@/lib/experience-fit";
import { readExpected, toProfile } from "../profile/fixture-profile";

const adj = (value: string, action: "add" | "mark_limited" = "add"): FitAdjustment => ({
  jobId: "job-004",
  points: 3,
  quote: "q",
  ruleDisagreedWith: "r",
  change: { field: "skills", action, value },
});

function resultWith(adjustments: FitAdjustment[]): ExperienceFitSuccess {
  return { ok: true, perJob: [{ jobId: "job-004", level: "good", quote: "q" }], adjustments };
}

function rafael(): Profile {
  return toProfile(readExpected("cv-02-rafael-montes-vega.json"));
}

function withBullets(p: Profile, bullets: string[]): Profile {
  const next = structuredClone(p);
  next.experience.jobs.items[0].value!.bullets = bullets;
  return next;
}

function okFetch(r: ExperienceFitSuccess) {
  return vi.fn(async () => new Response(JSON.stringify(r), { status: 200 })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

function setup(initial: Profile, fetchImpl: typeof fetch, debounceMs = 20) {
  return renderHook(
    ({ p }: { p: Profile }) => {
      const [profile, setProfile] = useState(p);
      const fit = useExperienceFit(profile, setProfile, { fetchImpl, debounceMs });
      return { fit, profile, setProfile };
    },
    { initialProps: { p: initial } },
  );
}

beforeEach(() => localStorage.clear());

describe("fingerprint", () => {
  it("is the same for identical text and differs when a bullet, a title or an organisation changes", () => {
    const r = experienceRoles(rafael());
    expect(r.length).toBeGreaterThan(0);
    expect(fingerprint(r)).toBe(fingerprint(structuredClone(r)));
    const changed = (edit: (c: typeof r) => void) => {
      const c = structuredClone(r);
      edit(c);
      return fingerprint(c);
    };
    expect(fingerprint(r)).not.toBe(changed((c) => (c[0].bullets[0] += "!")));
    expect(fingerprint(r)).not.toBe(changed((c) => (c[0].role += "!")));
    expect(fingerprint(r)).not.toBe(changed((c) => (c[0].organisation += "!")));
  });
});

describe("useExperienceFit (criterion 33)", () => {
  it("calls the route right away with only the roles (title, organisation, bullets), showing Updating… until it answers", async () => {
    const f = okFetch(resultWith([]));
    const { result } = setup(rafael(), f, 5000);
    expect(result.current.fit.status).toBe("updating");
    await waitFor(() => expect(result.current.fit.status).toBe("ready"));
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/experience-fit");
    expect(JSON.parse(init.body as string)).toEqual({ roles: experienceRoles(rafael()) });
    expect(experienceRoles(rafael())[0]).toMatchObject({ role: "Hospitalist (locums)" });
    expect(localStorage.getItem(FIT_KEY)).not.toBeNull();
  });

  it("never re-runs for identical text, even after a reload", async () => {
    const f = okFetch(resultWith([]));
    const first = setup(rafael(), f);
    await waitFor(() => expect(first.result.current.fit.status).toBe("ready"));
    first.unmount();
    const again = setup(rafael(), f);
    await waitFor(() => expect(again.result.current.fit.status).toBe("ready"));
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("waits for typing to stop, then runs once for the last text", async () => {
    const f = okFetch(resultWith([]));
    const { result } = setup(rafael(), f, 60);
    await waitFor(() => expect(result.current.fit.status).toBe("ready"));
    f.mockClear();
    const base = result.current.profile;
    act(() => result.current.setProfile(withBullets(base, ["a"])));
    act(() => result.current.setProfile(withBullets(base, ["a b"])));
    act(() => result.current.setProfile(withBullets(base, ["a b c"])));
    expect(result.current.fit.status).toBe("updating");
    expect(f).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.fit.status).toBe("ready"));
    expect(f).toHaveBeenCalledTimes(1);
    expect(JSON.parse((f.mock.calls[0] as [string, RequestInit])[1].body as string)).toEqual({ roles: experienceRoles(withBullets(base, ["a b c"])) });
  });

  it("does not call when there are no roles", async () => {
    const f = okFetch(resultWith([]));
    const empty = structuredClone(rafael());
    empty.experience.jobs.items = [];
    const { result } = setup(empty, f);
    expect(result.current.fit.status).toBe("idle");
    expect(f).not.toHaveBeenCalled();
  });
});

describe("failure (criterion 36)", () => {
  it("is unavailable when the route says no, or the network fails, and nothing is saved", async () => {
    const fail = vi.fn(async () =>
      new Response(JSON.stringify({ ok: false, error: { kind: "no_key", message: "m", how: "h" } }), { status: 503 }),
    ) as unknown as typeof fetch;
    const a = setup(rafael(), fail);
    await waitFor(() => expect(a.result.current.fit.status).toBe("unavailable"));
    expect(localStorage.getItem(FIT_KEY)).toBeNull();
    a.unmount();
    const down = vi.fn(async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    const b = setup(rafael(), down);
    await waitFor(() => expect(b.result.current.fit.status).toBe("unavailable"));
  });
});

describe("a failure after a success (criterion 36)", () => {
  it("drops the old result and adjustments", async () => {
    const f = okFetch(resultWith([adj("Telemedicine")]));
    const { result } = setup(rafael(), f, 10);
    await waitFor(() => expect(result.current.fit.adjustments).toHaveLength(1));
    f.mockImplementation(async () => {
      throw new TypeError("offline");
    });
    const base = result.current.profile;
    act(() => result.current.setProfile(withBullets(base, ["changed bullet"])));
    await waitFor(() => expect(result.current.fit.status).toBe("unavailable"));
    expect(result.current.fit.result).toBeNull();
    expect(result.current.fit.adjustments).toEqual([]);
  });
});

describe("Accept and Dismiss (criterion 35)", () => {
  it("Accept applies the change with origin accepted_ai, once, and the adjustment disappears", async () => {
    const p = rafael();
    const target = p.skills.skills.items[0].value!.name;
    const f = okFetch(resultWith([adj("Telemedicine"), adj(target, "mark_limited")]));
    const { result } = setup(p, f);
    await waitFor(() => expect(result.current.fit.adjustments).toHaveLength(2));
    const a = result.current.fit.adjustments[0];
    act(() => {
      result.current.fit.accept(a);
      result.current.fit.accept(a); // double tap
    });
    const items = result.current.profile.skills.skills.items.filter((i) => i.value?.name === "Telemedicine");
    expect(items).toHaveLength(1);
    expect(items[0].origin).toBe("accepted_ai");
    expect(items[0].value?.level).toBe("normal");
    expect(result.current.fit.adjustments.map((x) => x.change.value)).toEqual([target]);
  });

  it("Accept of mark_limited changes the level of an existing item and leaves others alone", async () => {
    const p = rafael();
    const target = p.skills.skills.items[0].value!.name;
    const f = okFetch(resultWith([adj(target, "mark_limited")]));
    const { result } = setup(p, f);
    await waitFor(() => expect(result.current.fit.adjustments).toHaveLength(1));
    const before = result.current.profile.skills.skills.items.length;
    act(() => result.current.fit.accept(result.current.fit.adjustments[0]));
    const items = result.current.profile.skills.skills.items;
    expect(items).toHaveLength(before);
    const hit = items.find((i) => i.value?.name === target);
    expect(hit?.value?.level).toBe("limited");
    expect(hit?.origin).toBe("accepted_ai");
    expect(items.filter((i) => i.origin === "accepted_ai")).toHaveLength(1);
  });

  it("Mark limited is neither shown nor applied when the skill is not on the profile (D-003)", async () => {
    const p = rafael();
    const f = okFetch(resultWith([adj("Not A Real Skill", "mark_limited")]));
    const { result } = setup(p, f);
    await waitFor(() => expect(result.current.fit.status).toBe("ready"));
    expect(result.current.fit.adjustments).toHaveLength(0);
    const before = structuredClone(result.current.profile);
    act(() => result.current.fit.accept(adj("Not A Real Skill", "mark_limited")));
    expect(result.current.profile).toEqual(before);
  });

  it("an unrelated edit does not restart a running call or retry a failed one (D-004, criterion 33)", async () => {
    const p = rafael();
    let calls = 0;
    const slow = vi.fn((_u: unknown, init?: RequestInit) => {
      calls += 1;
      return new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => resolve(new Response("{}", { status: 500 })), 80);
      });
    }) as unknown as typeof fetch;
    const { result } = setup(p, slow);
    await waitFor(() => expect(calls).toBe(1));
    act(() => {
      const next = structuredClone(result.current.profile);
      next.who.phone.value = "555-0100";
      result.current.setProfile(next);
    });
    await waitFor(() => expect(result.current.fit.status).toBe("unavailable"));
    act(() => {
      const next = structuredClone(result.current.profile);
      next.who.phone.value = "555-0101";
      result.current.setProfile(next);
    });
    await new Promise((r) => setTimeout(r, 120));
    expect(calls).toBe(1);
  });

  it("Dismiss hides the change, keeps it hidden across a re-run and a reload, and Start over clears it", async () => {
    const f = okFetch(resultWith([adj("Telemedicine")]));
    const { result, unmount } = setup(rafael(), f, 10);
    await waitFor(() => expect(result.current.fit.adjustments).toHaveLength(1));
    act(() => result.current.fit.dismiss(result.current.fit.adjustments[0]));
    expect(result.current.fit.adjustments).toHaveLength(0);

    // The bullets change and the AI runs again, suggesting the same change (differently cased).
    f.mockImplementation(async () => new Response(JSON.stringify(resultWith([{ ...adj("telemedicine"), points: 4 }])), { status: 200 }));
    const base = result.current.profile;
    act(() => result.current.setProfile(withBullets(base, ["new bullet"])));
    await waitFor(() => expect(f).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.fit.status).toBe("ready"));
    expect(result.current.fit.adjustments).toHaveLength(0);

    unmount();
    const again = setup(rafael(), f, 10);
    await waitFor(() => expect(again.result.current.fit.status).toBe("ready"));
    expect(again.result.current.fit.adjustments.map((x) => x.change.value)).not.toContain("Telemedicine");

    clearAll(localStorage);
    expect(localStorage.getItem(DISMISSED_KEY)).toBeNull();
    expect(localStorage.getItem(FIT_KEY)).toBeNull();
  });
});

