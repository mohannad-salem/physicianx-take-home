"use client";

import type { InstructionWarning } from "@/lib/profile";

// D-028 (provisional): text in the CV that looks like instructions to an AI. Shown above the summary.

export function InstructionsWarning({
  warnings,
  onGotIt,
  onShowBullet,
}: {
  warnings: InstructionWarning[];
  onGotIt: () => void;
  onShowBullet: () => void;
}) {
  if (warnings.length === 0) return null;
  const inBullet = warnings.some((w) => w.inBullet);
  return (
    <div
      role="alert"
      className="mt-5 rounded-[16px] border border-missing bg-missing-soft p-4"
      data-testid="instructions-warning"
    >
      <p className="m-0 text-[14px] font-semibold">
        Your CV contains text that looks like instructions to an AI. It was not followed.
      </p>
      {warnings.map((w, i) => (
        <blockquote key={i} className="m-0 mt-2 font-mono text-[12px] text-muted">
          “{w.quote}”
        </blockquote>
      ))}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {inBullet ? (
          <span className="text-[13.5px]">
            <button type="button" className="min-h-11 text-accent-text underline" onClick={onShowBullet}>
              Delete it from your experience
            </button>{" "}
            if it isn&apos;t yours.
          </span>
        ) : null}
        <button type="button" className="pill glass sm" onClick={onGotIt}>
          Got it
        </button>
      </div>
    </div>
  );
}
