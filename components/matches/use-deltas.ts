import { useEffect, useRef, useState } from "react";

/** How long "+2" / "−2" stays fully visible, and how long it takes to fade (docs/design.md, Motion). */
export const DELTA_SHOW_MS = 1600;
export const DELTA_FADE_MS = 250;

export interface Delta {
  amount: number;
  visible: boolean;
}

/**
 * Watches each job's % and reports how much it changed, for 1.6 s (criterion 29). `settleKey`
 * names the state of the AI part ("ready", "updating", ...): when it changes, the new numbers
 * become the baseline without a "+N", because the jump is the AI part arriving, not an edit.
 * Pass null while matches are locked.
 */
export function usePercentDeltas(
  percents: Record<string, number> | null,
  settleKey: string,
): Record<string, Delta> {
  const before = useRef<{ key: string; percents: Record<string, number> } | null>(null);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const serial = useRef(0);
  const [deltas, setDeltas] = useState<Record<string, Delta & { id: number }>>({});

  useEffect(() => {
    const t = timers.current;
    return () => {
      t.forEach(clearTimeout);
      t.clear();
    };
  }, []);

  useEffect(() => {
    const prev = before.current;
    if (!percents) {
      before.current = null;
      return;
    }
    before.current = { key: settleKey, percents };
    if (!prev || prev.key !== settleKey) return;

    const changed: Record<string, Delta & { id: number }> = {};
    for (const [jobId, now] of Object.entries(percents)) {
      const was = prev.percents[jobId];
      if (was !== undefined && was !== now) changed[jobId] = { amount: now - was, visible: true, id: ++serial.current };
    }
    const ids = Object.keys(changed);
    if (ids.length === 0) return;
    // A state update here is the point: the badge must appear after the new % is on screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeltas((d) => ({ ...d, ...changed }));
    const fade = setTimeout(() => {
      timers.current.delete(fade);
      setDeltas((d) => {
        const next = { ...d };
        for (const jobId of ids) if (next[jobId]?.id === changed[jobId].id) next[jobId] = { ...next[jobId], visible: false };
        return next;
      });
      const drop = setTimeout(() => {
        timers.current.delete(drop);
        setDeltas((d) => {
          const next = { ...d };
          for (const jobId of ids) if (next[jobId]?.id === changed[jobId].id) delete next[jobId];
          return next;
        });
      }, DELTA_FADE_MS);
      timers.current.add(drop);
    }, DELTA_SHOW_MS);
    timers.current.add(fade);
  }, [percents, settleKey]);

  return deltas;
}
