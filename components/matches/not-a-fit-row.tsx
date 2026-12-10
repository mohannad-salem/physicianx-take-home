"use client";

import type { Adjustment, Job, MatchResult } from "@/lib/matching";
import { Percent, DeltaBadge } from "./job-card";
import { JobDetails } from "./job-details";
import type { Delta } from "./use-deltas";

/** A compact row in "Not a fit right now", led by what would unblock it. Opens like a card (criterion 39). */
export function NotAFitRow({
  result,
  job,
  open,
  delta,
  onToggle,
}: {
  result: MatchResult;
  job: Job;
  open: boolean;
  delta?: Delta;
  onToggle: () => void;
}) {
  const panelId = `why-${job.id}`;
  const none = () => {};
  return (
    <div data-job={job.id} className="border-t border-line text-[13.5px]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="grid min-h-[44px] w-full grid-cols-[56px_minmax(0,1fr)] gap-2.5 border-0 bg-transparent px-0.5 py-2.5 text-left"
      >
        <Percent value={result.percent} className="text-[20px] text-muted" />
        <span className="min-w-0">
          <span className="font-semibold">{job.title}</span> · {job.location.city}, {job.location.state}
          <DeltaBadge delta={delta} />
          {result.blockedReasons.map((reason) => (
            <span key={reason} className="block">
              <span aria-hidden="true" className="text-accent-text">→ </span>
              {reason}
            </span>
          ))}
        </span>
      </button>
      {open ? (
        <div id={panelId} className="mb-2 overflow-hidden rounded-[14px] border border-line bg-surface">
          <JobDetails result={result} onAccept={none as (a: Adjustment) => void} onDismiss={none as (a: Adjustment) => void} />
        </div>
      ) : null}
    </div>
  );
}
