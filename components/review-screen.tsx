"use client";

import { useRef, useState } from "react";
import jobsFile from "@/starter-pack/jobs.json";
import { track } from "@/lib/analytics";
import {
  GROUPS,
  GROUP_LABELS,
  acknowledgeInstructions,
  applyDraft,
  allRows,
  answerCheck,
  answerItem,
  answerNone,
  clearAll,
  fieldState,
  fieldReach,
  instructionWarnings,
  nextToCheckOrder,
  rowSpec,
  saveProfile,
  summarise,
  summaryLine,
  withYearsInPractice,
  type ApplyResult,
  type Draft,
  type EditResult,
  type Profile,
} from "@/lib/profile";
import { FieldRow } from "./field-row";
import { MatchesPanel } from "./matches/matches-panel";
import { InstructionsWarning } from "./instructions-warning";
import { StartOver } from "./start-over";

const REACH = fieldReach(jobsFile.jobs);

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** Scrolls a field to the middle of the screen and, if it has an input, puts the cursor there. */
function showField(id: string): void {
  const el = document.getElementById(`field-${id}`);
  if (!el) return;
  el.scrollIntoView?.({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  const focusable = el.querySelector<HTMLElement>("input, select, textarea");
  (focusable ?? el).focus({ preventScroll: true });
}

/**
 * The profile column of the review screen: name, summary, hidden-instructions box, the seven
 * groups with every field in its state, "Next to check" and "Start over". Every edit is saved at
 * once. The matches panel sits beside it (below it on a phone) and reads the same live profile.
 */
export function ReviewScreen({
  initialProfile,
  onStartOver,
}: {
  initialProfile: Profile;
  onStartOver: () => void;
}) {
  const [profile, setProfile] = useState(initialProfile);
  const latest = useRef(initialProfile);
  const [ring, setRing] = useState<string | null>(null);
  const [openEditor, setOpenEditor] = useState<string | null>(null);
  // For the match_opened event (criterion 39): when this screen opened, and how many edits since.
  const [openedAt] = useState(() => Date.now());
  const edits = useRef(0);

  function commit(next: Profile) {
    const withYears = withYearsInPractice(next);
    latest.current = withYears;
    setProfile(withYears);
    saveProfile(localStorage, withYears);
  }

  function applyResult(id: string, result: EditResult) {
    // Always start from the newest profile so a quick second tap can't undo the first.
    commit(result.profile);
    setRing(null);
    setOpenEditor(null);
    if (result.changed) {
      edits.current += 1;
      track("field_corrected", { field: id, stateBefore: result.stateBefore });
    }
  }

  /** An accepted AI change from the matches panel: saved and shown like any other edit. */
  function onAiChange(next: Profile) {
    // Counts as an edit and sends field_corrected like a manual one (criterion 38).
    const before = latest.current;
    for (const id of ["skills", "procedures"] as const) {
      const ref = rowSpec(id)!.ref;
      if (JSON.stringify(before.skills[id]) !== JSON.stringify(next.skills[id])) {
        track("field_corrected", { field: id, stateBefore: fieldState(before, ref) });
      }
    }
    edits.current += 1;
    commit(next);
  }

  function sessionStats() {
    return { secondsSinceUpload: Math.round((Date.now() - openedAt) / 1000), edits: edits.current };
  }

  function onConfirm(id: string) {
    applyResult(id, answerCheck(latest.current, rowSpec(id)!));
  }
  function onAnswerItem(id: string, index: number, action: "confirm" | "mark_active" | "remove_checked") {
    applyResult(id, answerItem(latest.current, rowSpec(id)!, index, action));
  }
  function onNone(id: string) {
    applyResult(id, answerNone(latest.current, rowSpec(id)!.ref));
  }
  /** Applies what was typed to the newest profile, so a save never overwrites an answer given meanwhile. */
  function onSave(id: string, draft: Draft): ApplyResult {
    const r = applyDraft(latest.current, rowSpec(id)!, draft);
    if (r.ok) applyResult(id, r.result);
    return r;
  }

  function nextToCheck() {
    const order = nextToCheckOrder(latest.current, REACH);
    if (order.length === 0) return;
    const at = order.findIndex((r) => r.id === ring);
    const target = order[(at + 1) % order.length];
    setRing(target.id);
    showField(target.id);
  }

  function showBullet() {
    setOpenEditor("jobs");
    // Wait for the editor to open, then scroll to it.
    requestAnimationFrame(() => showField("jobs"));
  }

  function gotIt() {
    commit(acknowledgeInstructions(latest.current));
  }

  function startOver() {
    clearAll(localStorage);
    onStartOver();
  }

  const { toCheck, missing } = summarise(profile);
  const rows = allRows(profile, REACH);
  const name = profile.who.name.value;
  const sub = [profile.clinical.primarySpecialty.value, profile.clinical.subspecialty.value]
    .filter((v) => v && v !== "none")
    .join(" · ");
  const readSeconds = profile.flags.readSeconds;
  const subLine = [sub, typeof readSeconds === "number" ? `read in ${readSeconds} s` : ""].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto w-full max-w-[1300px] px-5 pb-10 max-[900px]:px-0">
      <div className="grid grid-cols-[minmax(0,1fr)_430px] overflow-hidden rounded-[22px] border border-line bg-bg max-[900px]:grid-cols-1 max-[900px]:rounded-none max-[900px]:border-x-0">
        <section aria-label="Your profile" className="px-10 pb-28 pt-8 max-[900px]:px-4 max-[900px]:pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="label-pill">From your CV</span>
            <span className="flex-1" />
            <span className="font-mono text-[11.5px] text-muted">Saved in this browser</span>
            <StartOver onConfirm={startOver} />
          </div>

          <h1 className="mb-1 mt-2.5 text-[40px] font-extralight leading-[1.1] tracking-[0.01em] max-[900px]:text-[32px]">
            {name ?? "Your profile"}
          </h1>
          {subLine ? <div className="text-[14px] text-muted">{subLine}</div> : null}

          <InstructionsWarning warnings={instructionWarnings(profile)} onGotIt={gotIt} onShowBullet={showBullet} />

          <div
            role="status"
            className="my-5 flex flex-wrap items-center gap-3 rounded-[16px] border border-card-border bg-surface px-4 py-3.5"
          >
            <span className="count border-check bg-check-soft text-check">{toCheck} to check</span>
            <span className={`count ${missing > 0 ? "border-missing text-missing" : "border-ok bg-ok-soft text-ok"}`}>
              {missing} missing
            </span>
            <span className="text-[13.5px] text-muted">{summaryLine(toCheck, missing)}</span>
            <span className="flex-1" />
            {toCheck + missing > 0 ? (
              <button type="button" className="pill main" onClick={nextToCheck}>
                Next to check
              </button>
            ) : null}
          </div>

          {GROUPS.map((group) => (
            <section key={group} aria-labelledby={`group-${group}`} className="mt-6 rounded-[18px] border border-line bg-surface px-5 pb-1.5 pt-1.5 max-[900px]:px-3.5">
              <span id={`group-${group}`} className="label-pill my-3.5">
                {GROUP_LABELS[group]}
              </span>
              {rows
                .filter((r) => r.group === group)
                .map((view) => (
                  <FieldRow
                    key={view.id}
                    view={view}
                    profile={profile}
                    ring={ring === view.id}
                    forceEditor={openEditor === view.id}
                    onSave={onSave}
                    onNone={onNone}
                    onConfirm={onConfirm}
                    onAnswerItem={onAnswerItem}
                    onCloseEditor={() => setOpenEditor(null)}
                  />
                ))}
            </section>
          ))}
        </section>
        <MatchesPanel
          profile={profile}
          onProfileChange={onAiChange}
          onJumpToField={showField}
          getSessionStats={sessionStats}
        />
      </div>
    </div>
  );
}

