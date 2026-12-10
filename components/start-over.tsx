"use client";

import { useState } from "react";

// "Start over" asks in place, never with a browser pop-up (design.md, criterion 20).

export function StartOver({ onConfirm }: { onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="pill glass sm" onClick={() => setAsking(true)}>
        Start over
      </button>
    );
  }
  return (
    <div role="group" aria-label="Start over" className="flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-surface px-3 py-2">
      <span className="text-[13.5px]">This clears your profile from this browser. Start over?</span>
      <button type="button" className="pill main sm" onClick={onConfirm}>
        Clear and start over
      </button>
      <button type="button" className="pill glass sm" onClick={() => setAsking(false)}>
        Keep my profile
      </button>
    </div>
  );
}
