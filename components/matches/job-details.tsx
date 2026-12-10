import type { Adjustment, GateStatus, MatchResult } from "@/lib/matching";
import { FIT_MAX } from "@/lib/matching";
import { describeChange, formatPoints, levelWords } from "./words";

const GLYPH: Record<GateStatus, { mark: string; tone: string; word: string }> = {
  passed: { mark: "✓", tone: "text-ok", word: "Passed" },
  partial: { mark: "½", tone: "text-check", word: "Partly" },
  blocked: { mark: "✗", tone: "text-missing", word: "Blocked" },
};

function Line({ mark, tone, label, children, points }: { mark: string; tone: string; label?: string; children: React.ReactNode; points?: string }) {
  return (
    <div className="grid grid-cols-[22px_minmax(0,1fr)_auto] gap-1.5 py-[3px] text-[13.5px]">
      <span className={`font-mono font-bold ${tone}`} aria-label={label} role={label ? "img" : undefined}>
        {mark}
      </span>
      <span className="min-w-0">{children}</span>
      <span className="font-mono text-[12px] text-muted">{points}</span>
    </div>
  );
}

/** What opens under a job: gate lines, fit lines and (for a job in the main list) the AI box (criterion 32). */
export function JobDetails({
  result,
  onAccept,
  onDismiss,
}: {
  result: MatchResult;
  onAccept: (a: Adjustment) => void;
  onDismiss: (a: Adjustment) => void;
}) {
  return (
    <div className="border-t border-line px-4 pb-4 pt-1">
      <span className="label-pill my-3.5 !text-[10px]">Can you take it</span>
      {result.gates.map((g) => (
        <Line key={g.gate} mark={GLYPH[g.result].mark} tone={GLYPH[g.result].tone} label={GLYPH[g.result].word} points={g.result === "partial" ? "−10" : undefined}>
          {g.line}
        </Line>
      ))}

      <span className="label-pill my-3.5 block w-fit !text-[10px]">How well it fits</span>
      {result.fitLines.map((l) => (
        <Line key={l.category} mark="" tone="" points={`${l.points}/${FIT_MAX[l.category]}`}>
          {l.line}
        </Line>
      ))}

      {result.group === "main" ? <AiBox result={result} onAccept={onAccept} onDismiss={onDismiss} /> : null}
    </div>
  );
}

function AiBox({ result, onAccept, onDismiss }: { result: MatchResult; onAccept: (a: Adjustment) => void; onDismiss: (a: Adjustment) => void }) {
  const ai = result.aiLine;
  return (
    <div className="mt-2.5 rounded-[14px] border border-ai bg-ai-soft px-3 py-2.5">
      <span className="tag border-ai text-ai">AI · experience fit</span>
      {ai.status === "updating" ? (
        <Line mark="◆" tone="text-ai">Updating…</Line>
      ) : ai.status === "unavailable" || ai.level === null ? (
        <Line mark="◆" tone="text-ai">Experience fit unavailable</Line>
      ) : (
        <Line mark="◆" tone="text-ai" points={`${ai.points}/20`}>
          {levelWords(ai.level)}
          {ai.quote ? <div className="mt-1 font-mono text-[12px] text-muted">“{ai.quote}”</div> : null}
        </Line>
      )}

      {ai.status !== "unavailable"
        ? result.adjustments.map((a) => (
            <div key={`${a.change.field}|${a.change.action}|${a.change.value}`} className="mt-2">
              <span className="tag border-ai text-ai">AI · suggested change</span>
              <Line mark="±" tone="text-ai" points={formatPoints(a.points)}>
                {a.ruleDisagreedWith} {describeChange(a.change)}
                <div className="mt-1 font-mono text-[12px] text-muted">“{a.quote}”</div>
              </Line>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button type="button" className="pill main sm" aria-label={`Accept: ${describeChange(a.change)}`} onClick={() => onAccept(a)}>
                  Accept
                </button>
                <button type="button" className="pill glass sm" aria-label={`Dismiss: ${describeChange(a.change)}`} onClick={() => onDismiss(a)}>
                  Dismiss
                </button>
              </div>
            </div>
          ))
        : null}
    </div>
  );
}
