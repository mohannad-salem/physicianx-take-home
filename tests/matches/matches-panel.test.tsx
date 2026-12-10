import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import Home from "@/app/page";
import { MatchesPanel } from "@/components/matches/matches-panel";
import { setSink, type AnalyticsEvent } from "@/lib/analytics";
import { computeMatches, loadJobs } from "@/lib/matching";
import { loadProfile, summarise, type Profile } from "@/lib/profile";
import { matchProfile } from "../matching/helpers";
import { readExpected, toProfile } from "../profile/fixture-profile";
import { fitBody, QUOTE, rafaelUnlocked, save, stubFit, teaching } from "./helpers";

const JOBS = loadJobs();
let events: AnalyticsEvent[] = [];

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = "dark";
  events = [];
  setSink((e) => events.push(e));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const panel = () => screen.getByRole("complementary", { name: "Job matches" });

describe("locked panel (criterion 21)", () => {
  it("shows the title and the count, no % anywhere, and a button to the first missing field", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    save(p);
    stubFit(fitBody());
    render(<Home />);
    const state = computeMatches(p, null);
    if (!state.locked) throw new Error("expected locked");
    expect(within(panel()).getByRole("heading", { name: "Your matches" })).toBeInTheDocument();
    expect(
      within(panel()).getByText(`Add ${state.missing.length} missing detail${state.missing.length === 1 ? "" : "s"} to see your matches`),
    ).toBeInTheDocument();
    expect(panel().textContent).not.toMatch(/%|percent/);
    expect(screen.queryAllByText(/percent match/)).toHaveLength(0);

    fireEvent.click(within(panel()).getByRole("button", { name: "Show me the first one" }));
    const target = document.getElementById(`field-${state.missing[0].id}`)!;
    expect(target.scrollIntoView).toHaveBeenCalled();
  });
});

describe("matches (criteria 24, 30, 31, 32)", () => {
  it("shows the main list with accessible % names, the unchecked line, and blocked rows led by what unblocks them", async () => {
    const p = rafaelUnlocked();
    save(p);
    stubFit(fitBody());
    render(<Home />);
    expect(await within(panel()).findByText("94 percent match")).toBeInTheDocument();
    const { toCheck } = summarise(p);
    expect(within(panel()).getByText(`Based on ${toCheck} unchecked field${toCheck === 1 ? "" : "s"}`)).toBeInTheDocument();

    const state = computeMatches(p, null);
    if (state.locked) throw new Error("expected unlocked");
    expect(state.main.map((m) => m.jobId)).toEqual(["job-004"]);
    expect(within(panel()).getByRole("heading", { name: "Not a fit right now" })).toBeInTheDocument();
    const row = panel().querySelector('[data-job="job-010"]')!;
    expect(row.textContent).toContain("You don't have a Michigan licence");
    expect(row.textContent).toContain("40 percent match");
    expect(panel().querySelectorAll("[data-job]")).toHaveLength(12);
    expect(within(panel()).queryByText(/No jobs you can take yet/)).toBeNull();
  });

  it("drops the unchecked line once nothing is left to check", async () => {
    const p = rafaelUnlocked();
    p.clinical.subspecialty.state = "from_cv";
    save(p);
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    expect(within(panel()).queryByText(/unchecked field/)).toBeNull();
  });

  it("says so when no job is in the main list, above the closest ones", async () => {
    const p = rafaelUnlocked();
    p.clinical.primarySpecialty = { ...p.clinical.primarySpecialty, value: "Dermatology" };
    save(p);
    stubFit(fitBody());
    render(<Home />);
    expect(
      await within(panel()).findByText("No jobs you can take yet. The closest are below, each with what would change that."),
    ).toBeInTheDocument();
    expect(panel().querySelectorAll("[data-job]")).toHaveLength(12);
    expect(within(panel()).getByRole("heading", { name: "Not a fit right now" })).toBeInTheDocument();
  });

  it("a blocked job's row lists every blocker, visa first and licence last", async () => {
    save(rafaelUnlocked());
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    const row = panel().querySelector('[data-job="job-003"]') as HTMLElement;
    const lines = Array.from(row.querySelectorAll("button span.block")).map((e) => e.textContent ?? "");
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines[0]).toMatch(/H-1B|J-1|TN|sponsor/);
    expect(lines.at(-1)).toMatch(/licence/);
  });

  it("opens a card to the gate lines, fit lines and the AI box with its quote", async () => {
    save(rafaelUnlocked());
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    const card = panel().querySelector('[data-job="job-004"]') as HTMLElement;
    expect(within(card).queryByText("Can you take it")).toBeNull();
    const top = within(card).getByRole("button", { expanded: false });
    fireEvent.click(top);
    expect(top).toHaveAttribute("aria-expanded", "true");
    expect(within(card).getByText("Can you take it")).toBeInTheDocument();
    expect(within(card).getByText("How well it fits")).toBeInTheDocument();
    expect(within(card).getAllByText(/^\d+\/\d+$/).length).toBeGreaterThanOrEqual(5);
    expect(within(card).getByText("30/30")).toBeInTheDocument();
    expect(within(card).getByText("AI · experience fit")).toBeInTheDocument();
    expect(within(card).getByText(`“${QUOTE}”`)).toBeInTheDocument();
    expect(within(card).getByText("14/20")).toBeInTheDocument();
    fireEvent.click(top);
    expect(within(card).queryByText("Can you take it")).toBeNull();
  });

  it("opens a blocked row to its reasons too", async () => {
    save(rafaelUnlocked());
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    const row = panel().querySelector('[data-job="job-010"]') as HTMLElement;
    fireEvent.click(within(row).getByRole("button"));
    expect(within(row).getByText("Can you take it")).toBeInTheDocument();
    expect(within(row).getByText("How well it fits")).toBeInTheDocument();
    expect(within(row).queryByText("AI · experience fit")).toBeNull();
  });
});

describe("match_opened (criteria 39, 40)", () => {
  it("fires once per opening, with the numbers and no personal text", async () => {
    const p = rafaelUnlocked();
    save(p);
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    const card = panel().querySelector('[data-job="job-004"]') as HTMLElement;
    const row = panel().querySelector('[data-job="job-010"]') as HTMLElement;
    fireEvent.click(within(card).getByRole("button"));
    fireEvent.click(within(card).getByRole("button")); // closing does not fire
    fireEvent.click(within(row).getByRole("button"));

    const opened = events.filter((e) => e.name === "match_opened");
    expect(opened).toHaveLength(2);
    expect(opened[0].data).toMatchObject({
      jobId: "job-004",
      percent: 94,
      place: 1,
      group: "main",
      edits: 0,
      jobsPerGroup: { main: 1, not_a_fit_now: 11 },
      topPercent: 94,
      uncheckedFieldsLeft: summarise(p).toCheck,
    });
    expect(typeof (opened[0].data as { secondsSinceUpload: number }).secondsSinceUpload).toBe("number");
    expect(opened[1].data).toMatchObject({ jobId: "job-010", percent: 40, place: expect.any(Number), group: "not_a_fit_now" });

    const sent = JSON.stringify(opened);
    for (const secret of ["Rafael", "r.montesvega", "973-555", QUOTE, "Pine Coast"]) expect(sent).not.toContain(secret);
    expect(Object.keys(opened[0].data).sort()).toEqual(
      ["edits", "group", "jobId", "jobsPerGroup", "percent", "place", "secondsSinceUpload", "topPercent", "uncheckedFieldsLeft"],
    );
  });
});

describe("AI line and adjustments (criteria 35, 36)", () => {
  it("shows 'Updating…' while the call runs", async () => {
    save(rafaelUnlocked());
    let release!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => (release = r))));
    render(<Home />);
    const card = (await waitFor(() => panel().querySelector('[data-job="job-004"]'))) as HTMLElement;
    fireEvent.click(within(card).getByRole("button"));
    expect(within(card).getByText("Updating…")).toBeInTheDocument();
    await act(async () => release(new Response(JSON.stringify(fitBody()), { status: 200 })));
    expect(await within(card).findByText("14/20")).toBeInTheDocument();
    expect(within(card).queryByText("Updating…")).toBeNull();
  });

  it("says 'Experience fit unavailable' when the call fails, scales the rules to 100, and keeps working", async () => {
    const p = rafaelUnlocked();
    save(p);
    stubFit("fail");
    render(<Home />);
    const scaled = computeMatches(p, null);
    if (scaled.locked) throw new Error("unlocked expected");
    const top = scaled.main[0];
    expect(await within(panel()).findByText(`${top.percent} percent match`)).toBeInTheDocument();
    const card = panel().querySelector('[data-job="job-004"]') as HTMLElement;
    fireEvent.click(within(card).getByRole("button"));
    await waitFor(() => expect(within(card).getByText("Experience fit unavailable")).toBeInTheDocument());
    expect(within(card).getByText("Can you take it")).toBeInTheDocument();
    expect(top.percent).toBeGreaterThan(0);
  });

  it("Accept applies the change once even on a double tap, and the suggestion disappears", async () => {
    save(rafaelUnlocked());
    stubFit(fitBody([teaching]));
    render(<Home />);
    await within(panel()).findByText("96 percent match"); // 94, plus the +2 suggestion
    const card = panel().querySelector('[data-job="job-004"]') as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { expanded: false }));
    expect(within(card).getByText("AI · suggested change")).toBeInTheDocument();
    expect(within(card).getByText("+2")).toBeInTheDocument();
    expect(within(card).getByText("“chief resident last 6 mo - informal”")).toBeInTheDocument();

    const accept = within(card).getByRole("button", { name: /^Accept/ });
    fireEvent.click(accept);
    fireEvent.click(accept);

    expect(within(card).queryByText("AI · suggested change")).toBeNull();
    const saved = loadProfile(localStorage)!;
    const mine = saved.skills.skills.items.filter((i) => i.value?.name.toLowerCase() === "teaching");
    expect(mine).toHaveLength(1);
    expect(mine[0].origin).toBe("accepted_ai");
  });

  it("Dismiss hides the suggestion and leaves the profile alone", async () => {
    const before = rafaelUnlocked();
    save(before);
    stubFit(fitBody([teaching]));
    render(<Home />);
    await within(panel()).findByText("96 percent match"); // 94, plus the +2 suggestion
    const card = panel().querySelector('[data-job="job-004"]') as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { expanded: false }));
    fireEvent.click(within(card).getByRole("button", { name: /^Dismiss/ }));
    expect(within(card).queryByText("AI · suggested change")).toBeNull();
    expect(loadProfile(localStorage)!.skills.skills.items).toHaveLength(before.skills.skills.items.length);
  });
});

describe("+N / −N (criterion 29)", () => {
  function setup(profile: Profile) {
    stubFit(fitBody());
    const props = { onProfileChange: () => {}, onJumpToField: () => {}, getSessionStats: () => ({ secondsSinceUpload: 0, edits: 0 }) };
    const view = render(<MatchesPanel profile={profile} {...props} />);
    return { view, props };
  }

  it("shows the change next to the title for 1.6 s, then removes it, and never reorders the list", async () => {
    const before = rafaelUnlocked();
    const { view, props } = setup(before);
    await within(panel()).findByText("94 percent match");

    vi.useFakeTimers();
    const after = structuredClone(before);
    after.skills.skills.items = after.skills.skills.items.filter((i) => i.value?.name !== "inpatient medicine");
    view.rerender(<MatchesPanel profile={after} {...props} />);

    const order = () => [...panel().querySelectorAll("[data-job]")].map((e) => e.getAttribute("data-job"));
    const delta = screen.getByTestId("delta");
    expect(delta.textContent).toMatch(/^−\d+$/);
    expect(within(panel()).getByText("90 percent match")).toBeInTheDocument(); // criterion 27's worked example
    const orderNow = order();

    act(() => { vi.advanceTimersByTime(1599); });
    expect(screen.getByTestId("delta")).toHaveClass("opacity-100");
    act(() => { vi.advanceTimersByTime(2); });
    expect(screen.getByTestId("delta")).toHaveClass("opacity-0");
    act(() => { vi.advanceTimersByTime(300); });
    expect(screen.queryByTestId("delta")).toBeNull();
    expect(order()).toEqual(orderNow);
  });

  it("shows no change when the matches first appear", async () => {
    const { view, props } = setup(rafaelUnlocked());
    await within(panel()).findByText("94 percent match");
    expect(screen.queryByTestId("delta")).toBeNull();
    view.unmount();
    void props;
  });
});

describe("phone bar and sheet (D-031)", () => {
  it("while locked: 'N missing details' with 'Show me', which jumps to the first missing field", () => {
    const p = toProfile(readExpected("cv-02-rafael-montes-vega.json"));
    save(p);
    stubFit(fitBody());
    render(<Home />);
    const state = computeMatches(p, null);
    if (!state.locked) throw new Error("expected locked");
    expect(screen.queryByRole("button", { name: "View matches" })).toBeNull();
    const n = `${state.missing.length} missing detail${state.missing.length === 1 ? "" : "s"}`;
    expect(screen.getByText(n)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));
    expect(document.getElementById(`field-${state.missing[0].id}`)!.scrollIntoView).toHaveBeenCalled();
  });

  it("once unlocked: a short summary and 'View matches', which opens the full-screen sheet with 'Close'", async () => {
    save(rafaelUnlocked());
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    expect(screen.getByText(/1 job you can take/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show me" })).toBeNull();

    expect(panel()).toHaveAttribute("data-sheet", "closed");
    fireEvent.click(screen.getByRole("button", { name: "View matches" }));
    expect(panel()).toHaveAttribute("data-sheet", "open");
    expect(screen.queryByRole("button", { name: "View matches" })).toBeNull();
    fireEvent.click(within(panel()).getByRole("button", { name: "Close" }));
    expect(panel()).toHaveAttribute("data-sheet", "closed");
    expect(screen.getByRole("button", { name: "View matches" })).toHaveFocus();
  });

  it("Escape closes the sheet", async () => {
    save(rafaelUnlocked());
    stubFit(fitBody());
    render(<Home />);
    await within(panel()).findByText("94 percent match");
    fireEvent.click(screen.getByRole("button", { name: "View matches" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(panel()).toHaveAttribute("data-sheet", "closed");
  });
});

describe("motion and themes", () => {
  it("reduced motion turns off every transition and animation, including the +N fade", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\*\s*{[^}]*transition: none !important[^}]*animation: none !important/);
    expect(css).toMatch(/\.delta-in\s*{/);
  });

  it("uses only theme colours, so dark and light both work", () => {
    for (const f of ["matches-panel", "job-card", "job-details", "not-a-fit-row"]) {
      const src = readFileSync(`components/matches/${f}.tsx`, "utf8");
      expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|rgba\(/);
    }
  });

  it("matchProfile sanity: the fixture profile unlocks the matches", () => {
    expect(computeMatches(matchProfile(readExpected("cv-02-rafael-montes-vega.json")), null).locked).toBe(false);
    expect(JOBS).toHaveLength(12);
  });
});
