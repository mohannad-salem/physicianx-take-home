"use client";

import type { Adjustment, Job, MatchResult } from "@/lib/matching";
import type { Delta } from "./use-deltas";
import { formatPoints } from "./words";
import { JobDetails } from "./job-details";

/** The big % with its accessible name: "94 percent match" (design.md, Accessibility). */
export function Percent({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`font-extralight tabular-nums ${className}`}>
      <span aria-hidden="true">
        {value}
        <small className="text-[16px]">%</small>
      </span>
      <span className="sr-only">{value} percent match</span>
    </span>
  );
}

export function DeltaBadge({ delta }: { delta?: Delta }) {
  if (!delta) return null;
  return (
    <span
      data-testid="delta"
      className={`delta-in ml-1.5 font-mono text-[12px] transition-opacity duration-[250ms] ${delta.visible ? "opacity-100" : "opacity-0"} ${
        delta.amount > 0 ? "text-ok" : "text-missing"
      }`}
    >
      {formatPoints(delta.amount)}
    </span>
  );
}

function Meter({ result }: { result: MatchResult }) {
  const counted = result.group === "main" && result.aiLine.level !== null;
  const ai = counted ? Math.max(0, Math.min(result.percent, result.aiLine.points + result.adjustmentPoints)) : 0;
  const rules = result.percent - ai;
  return (
    <div aria-hidden="true" className="mx-4 mb-3.5 flex h-[3px] overflow-hidden rounded-[3px] bg-line">
      <i className="block bg-accent" style={{ width: `${rules}%` }} />
      <i
        className="block"
        style={{ width: `${ai}%`, background: "repeating-linear-gradient(135deg, var(--ai) 0 3px, transparent 3px 6px)" }}
      />
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" className={`text-muted transition-transform duration-[180ms] ${open ? "rotate-90" : ""}`}>
      <path d="M7 4l5 5-5 5" />
    </svg>
  );
}

/** A job in the main list. Clicking the whole top row opens or closes it (criterion 32). */
export function JobCard({
  result,
  job,
  open,
  delta,
  onToggle,
  onAccept,
  onDismiss,
}: {
  result: MatchResult;
  job: Job;
  open: boolean;
  delta?: Delta;
  onToggle: () => void;
  onAccept: (a: Adjustment) => void;
  onDismiss: (a: Adjustment) => void;
}) {
  const panelId = `why-${job.id}`;
  return (
    <div data-job={job.id} className="mb-3 overflow-hidden rounded-[18px] border border-card-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="grid min-h-[60px] w-full grid-cols-[78px_minmax(0,1fr)_18px] items-center gap-3 border-0 bg-transparent px-4 py-3.5 text-left"
      >
        <Percent value={result.percent} className="text-[34px] leading-none" />
        <span className="min-w-0">
          <span className="font-semibold">{job.title}</span>
          <DeltaBadge delta={delta} />
          <br />
          <span className="text-[13px] text-muted">
            {job.organization} · {job.location.city}, {job.location.state}
          </span>
        </span>
        <Chevron open={open} />
      </button>
      <Meter result={result} />
      {open ? (
        <div id={panelId}>
          <JobDetails result={result} onAccept={onAccept} onDismiss={onDismiss} />
        </div>
      ) : null}
    </div>
  );
}
