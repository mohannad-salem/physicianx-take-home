"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { useExperienceFit } from "@/lib/experience-fit";
import {
  computeMatches,
  loadJobs,
  type Adjustment,
  type Job,
  type MatchResult,
} from "@/lib/matching";
import { summarise, type Profile } from "@/lib/profile";
import { JobCard } from "./job-card";
import { NotAFitRow } from "./not-a-fit-row";
import { toMatchingFit } from "./to-matching-fit";
import { usePercentDeltas } from "./use-deltas";
import { plural } from "./words";

const JOBS = loadJobs();
const JOB_BY_ID = new Map<string, Job>(JOBS.map((j) => [j.id, j]));

export interface MatchesPanelProps {
  profile: Profile;
  /** Takes the profile an accepted AI change produces (saves it and shows it). */
  onProfileChange: (next: Profile) => void;
  /** Scrolls to a field of the profile column. */
  onJumpToField: (fieldId: string) => void;
  /** Read when a job is opened, for the match_opened event (criterion 39). */
  getSessionStats: () => { secondsSinceUpload: number; edits: number };
  /** Test hook: passed through to useExperienceFit. */
  fitOptions?: Parameters<typeof useExperienceFit>[2];
}

/**
 * The right column (D-011): locked until nothing a rule reads is Missing (D-013), then the 12 jobs
 * with their reasons. On a phone it is a full-screen sheet opened from a bottom bar (D-031).
 */
export function MatchesPanel({ profile, onProfileChange, onJumpToField, getSessionStats, fitOptions }: MatchesPanelProps) {
  const fit = useExperienceFit(profile, onProfileChange, fitOptions);
  const state = useMemo(() => computeMatches(profile, toMatchingFit(fit)), [profile, fit.status, fit.result, fit.adjustments]); // eslint-disable-line react-hooks/exhaustive-deps
  const { toCheck } = summarise(profile);

  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [sheet, setSheet] = useState(false);
  const viewButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  const percents = useMemo(
    () => (state.locked ? null : Object.fromEntries(state.all.map((r) => [r.jobId, r.percent]))),
    [state],
  );
  const deltas = usePercentDeltas(percents, fit.status);

  // A full-screen sheet: Escape closes it and focus goes back to the button that opened it.
  useEffect(() => {
    if (!sheet) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  /** The hook's own copy of an adjustment, which is the type its Accept and Dismiss take. */
  function fromHook(a: Adjustment) {
    return fit.adjustments.find(
      (h) => h.jobId === a.jobId && h.change.field === a.change.field && h.change.action === a.change.action && h.change.value === a.change.value,
    );
  }

  function closeSheet() {
    setSheet(false);
    returnFocus.current = true;
  }

  // The bar's button is gone while the sheet is open, so focus goes back to it once it is back.
  useEffect(() => {
    if (!sheet && returnFocus.current) {
      returnFocus.current = false;
      viewButton.current?.focus();
    }
  }, [sheet]);

  function toggle(result: MatchResult) {
    const wasOpen = open.has(result.jobId);
    const next = new Set(open);
    if (wasOpen) next.delete(result.jobId);
    else next.add(result.jobId);
    setOpen(next);
    if (wasOpen || state.locked) return;
    const stats = getSessionStats();
    track("match_opened", {
      jobId: result.jobId,
      percent: result.percent,
      place: result.rank,
      group: result.group,
      secondsSinceUpload: stats.secondsSinceUpload,
      edits: stats.edits,
      jobsPerGroup: { main: state.main.length, not_a_fit_now: state.notAFit.length },
      topPercent: state.all.reduce((top, r) => Math.max(top, r.percent), 0),
      uncheckedFieldsLeft: toCheck,
    });
  }

  function jump(fieldId: string) {
    setSheet(false);
    onJumpToField(fieldId);
  }

  const firstMissing = state.locked ? state.missing[0]?.id : undefined;

  return (
    <>
      <aside
        aria-label="Job matches"
        data-sheet={sheet ? "open" : "closed"}
        className={`sticky top-[70px] max-h-[calc(100vh-70px)] self-start overflow-auto border-l border-line bg-gradient-to-b from-accent/[0.06] to-transparent px-7 pb-12 pt-8 max-[900px]:fixed max-[900px]:inset-0 max-[900px]:z-20 max-[900px]:max-h-none max-[900px]:border-0 max-[900px]:bg-bg max-[900px]:p-[18px] ${
          sheet ? "" : "max-[900px]:hidden"
        }`}
      >
        <span className="label-pill">Job matches</span>
        <div className="flex items-center gap-2.5">
          <h2 className="m-0 mt-2 text-[30px] font-extralight">Your matches</h2>
          <span className="flex-1" />
          <button ref={closeButton} type="button" className="pill glass sm hidden max-[900px]:inline-flex max-[900px]:items-center" onClick={closeSheet}>
            Close
          </button>
        </div>

        {state.locked ? (
          <div className="mt-3.5 rounded-[16px] border border-card-border bg-surface px-4 py-4">
            <p className="m-0 text-[15px]">Add {plural(state.missing.length, "missing detail", "missing details")} to see your matches</p>
            <button type="button" className="pill main mt-3" onClick={() => firstMissing && jump(firstMissing)}>
              Show me the first one
            </button>
          </div>
        ) : (
          <Unlocked
            state={state}
            toCheck={toCheck}
            open={open}
            deltas={deltas}
            onToggle={toggle}
            onAccept={(a) => {
              const found = fromHook(a);
              if (found) fit.accept(found);
            }}
            onDismiss={(a) => {
              const found = fromHook(a);
              if (found) fit.dismiss(found);
            }}
          />
        )}
      </aside>

      {sheet ? null : (
        <div className="fixed inset-x-0 bottom-0 z-10 hidden items-center gap-2.5 border-t border-line bg-bg-deep/90 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-[10px] max-[900px]:flex">
          {state.locked ? (
            <>
              <span className="text-[14px]">
                <b>{plural(state.missing.length, "missing detail", "missing details")}</b>
              </span>
              <span className="flex-1" />
              <button type="button" className="pill main" onClick={() => firstMissing && jump(firstMissing)}>
                Show me
              </button>
            </>
          ) : (
            <>
              <span className="text-[14px]">
                <b>{plural(state.main.length, "job you can take", "jobs you can take")}</b> · {state.notAFit.length} not a fit right now
              </span>
              <span className="flex-1" />
              <button ref={viewButton} type="button" className="pill main" onClick={() => setSheet(true)}>
                View matches
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}

function Unlocked({
  state,
  toCheck,
  open,
  deltas,
  onToggle,
  onAccept,
  onDismiss,
}: {
  state: Extract<ReturnType<typeof computeMatches>, { locked: false }>;
  toCheck: number;
  open: ReadonlySet<string>;
  deltas: ReturnType<typeof usePercentDeltas>;
  onToggle: (r: MatchResult) => void;
  onAccept: (a: Adjustment) => void;
  onDismiss: (a: Adjustment) => void;
}) {
  return (
    <div>
      {toCheck > 0 ? (
        <div className="mb-[18px] mt-1.5 text-[13px] text-check">Based on {plural(toCheck, "unchecked field", "unchecked fields")}</div>
      ) : (
        <div className="mb-[18px]" />
      )}

      {state.main.length === 0 ? (
        <p className="mb-3 text-[13.5px] text-muted">
          No jobs you can take yet. The closest are below, each with what would change that.
        </p>
      ) : null}
      {state.main.map((r) => (
        <JobCard
          key={r.jobId}
          result={r}
          job={JOB_BY_ID.get(r.jobId)!}
          open={open.has(r.jobId)}
          delta={deltas[r.jobId]}
          onToggle={() => onToggle(r)}
          onAccept={onAccept}
          onDismiss={onDismiss}
        />
      ))}

      {state.notAFit.length > 0 ? (
        <section aria-labelledby="not-a-fit" className="mt-7">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h3 id="not-a-fit" className="m-0 text-[22px] font-extralight">
              Not a fit right now
            </h3>
            <span className="font-mono text-[11.5px] uppercase text-muted">{plural(state.notAFit.length, "job", "jobs")}</span>
          </div>
          {state.notAFit.map((r) => (
            <NotAFitRow key={r.jobId} result={r} job={JOB_BY_ID.get(r.jobId)!} open={open.has(r.jobId)} delta={deltas[r.jobId]} onToggle={() => onToggle(r)} />
          ))}
        </section>
      ) : null}

      <div className="mt-[18px] flex flex-wrap gap-3.5 text-[12px] text-muted">
        <span>
          <i className="mr-[5px] inline-block h-[3px] w-3.5 align-middle bg-accent" />
          Rules
        </span>
        <span>
          <i
            className="mr-[5px] inline-block h-[3px] w-3.5 align-middle"
            style={{ background: "repeating-linear-gradient(135deg, var(--ai) 0 3px, transparent 3px 6px)" }}
          />
          AI experience fit
        </span>
        <span>½ partial, −10 each</span>
      </div>
    </div>
  );
}
