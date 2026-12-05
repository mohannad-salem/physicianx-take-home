"use client";

import { useState } from "react";
import { loadDraft, rowSpec, type ApplyResult, type Draft, type Profile, type RowView } from "@/lib/profile";
import { FieldEditor } from "./field-editor";

// One field of the profile in its state (D-010, docs/design.md): quiet, Please check, or Missing.

export function FieldRow({
  view,
  profile,
  ring,
  forceEditor,
  onSave,
  onNone,
  onConfirm,
  onAnswerItem,
  onCloseEditor,
}: {
  view: RowView;
  profile: Profile;
  ring: boolean;
  /** Opens the editor from outside (the hidden-instructions link). */
  forceEditor: boolean;
  onSave: (id: string, draft: Draft) => ApplyResult;
  onNone: (id: string) => void;
  onConfirm: (id: string) => void;
  /** Answers one flagged value of a list, and only that one. */
  onAnswerItem: (id: string, index: number, action: "confirm" | "mark_active" | "remove_checked") => void;
  /** The editor opened from outside was closed. */
  onCloseEditor: (id: string) => void;
}) {
  const spec = rowSpec(view.id)!;
  // A draft left from before a refresh reopens its editor.
  const [editing, setEditing] = useState(() => loadDraft(localStorage, view.id) !== null);
  const missing = view.state === "missing";
  const check = view.state === "check";
  const derived = spec.editor.kind === "derived";
  const showEditor = !derived && (missing || editing || forceEditor);
  const canBeNone = "none" in spec.editor && spec.editor.none === true;

  const tone = check
    ? "border-l-[3px] border-l-check bg-gradient-to-r from-check-soft to-transparent -mx-5 pl-[17px] pr-5 py-3.5 max-[900px]:-mx-3.5 max-[900px]:pl-[11px] max-[900px]:pr-3.5"
    : missing
      ? "border-l-[3px] border-l-missing bg-gradient-to-r from-missing-soft to-transparent -mx-5 pl-[17px] pr-5 py-3.5 max-[900px]:-mx-3.5 max-[900px]:pl-[11px] max-[900px]:pr-3.5"
      : "py-3";

  const affects = view.affects > 0 ? ` · affects ${view.affects} ${view.affects === 1 ? "job" : "jobs"}` : "";

  return (
    <div
      id={`field-${view.id}`}
      data-state={view.state}
      data-ring={ring ? "true" : undefined}
      tabIndex={-1}
      className={`grid grid-cols-[180px_minmax(0,1fr)] gap-4 border-t border-line first:border-t-0 max-[900px]:grid-cols-1 max-[900px]:gap-0.5 ${tone} ${
        ring ? "shadow-[0_0_0_3px_color-mix(in_srgb,var(--check)_35%,transparent)]" : ""
      }`}
    >
      <div className="text-[13.5px] text-muted">{view.label}</div>
      <div className="min-w-0">
        {check ? <span className="tag text-check border-check">Please check{affects}</span> : null}
        {missing ? <span className="tag text-missing border-missing">Missing · please add{affects}</span> : null}
        {view.addedByYou && !check && !missing ? <span className="tag text-accent-text border-accent-text">Added by you</span> : null}
        {(check || missing || view.addedByYou) && (view.text || view.chips.length > 0) ? <br /> : null}

        {view.text ? <span>{view.text}</span> : null}
        {view.chips.length > 0 ? (
          <span className="flex flex-wrap gap-1.5">
            {view.chips.map((c, i) => (
              <span
                key={i}
                className={`rounded-full border bg-surface-2 px-3 py-0.5 text-[13.5px] ${c.needsCheck ? "border-check" : "border-line"}`}
              >
                {c.text}
                {c.source ? <span className="ml-1 font-mono text-[11.5px] text-muted">“{c.source}”</span> : null}
              </span>
            ))}
          </span>
        ) : null}
        {view.source && !check ? <span className="ml-1 font-mono text-[11.5px] text-muted">from “{view.source}”</span> : null}

        {view.flagged.map((item) =>
          showEditor ? null : (
            <div key={item.index} className="mt-3 border-t border-line pt-2 first:border-t-0 first:pt-0" data-testid="flagged-item">
              <div className="text-[13.5px] font-semibold">{item.text}</div>
              {item.reason ? <div className="mt-1 text-[13.5px]">{item.reason}</div> : null}
              {item.quote ? <div className="mt-1 font-mono text-[12px] text-muted">“{item.quote}”</div> : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="pill main sm"
                  aria-label={`${item.answers.confirm}: ${item.text}`}
                  onClick={() => onAnswerItem(view.id, item.index, "confirm")}
                >
                  {item.answers.confirm}
                </button>
                <button
                  type="button"
                  className="pill glass sm"
                  aria-label={`${item.answers.alt}: ${item.text}`}
                  onClick={() =>
                    item.answers.altAction === "edit"
                      ? setEditing(true)
                      : onAnswerItem(view.id, item.index, item.answers.altAction as "mark_active" | "remove_checked")
                  }
                >
                  {item.answers.alt}
                </button>
              </div>
            </div>
          ),
        )}
        {check && view.reason ? <div className="mt-1.5 text-[13.5px]">{view.reason}</div> : null}
        {check && view.quote ? <div className="mt-1 font-mono text-[12px] text-muted">“{view.quote}”</div> : null}
        {missing && derived ? (
          <div className="text-[13.5px] text-muted">We work this out from your residency and job dates. Add them to see it here.</div>
        ) : null}

        {check && view.flagged.length === 0 && view.answers && !showEditor ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" className="pill main sm" onClick={() => onConfirm(view.id)}>
              {view.answers.confirm}
            </button>
            <button
              type="button"
              className="pill glass sm"
              onClick={() => (view.answers!.altAction === "edit" ? setEditing(true) : setEditing(true))}
            >
              {view.answers.alt}
            </button>
          </div>
        ) : null}

        {!check && !missing && !derived && !showEditor ? (
          <button
            type="button"
            className="-my-2 ml-2 inline-flex min-h-11 items-center px-1 text-[13px] text-accent-text underline"
            aria-label={`Edit ${view.label}`}
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
        ) : null}

        {showEditor ? (
          <FieldEditor
            profile={profile}
            spec={spec}
            onSave={(draft) => {
              const r = onSave(view.id, draft);
              if (r.ok) setEditing(false);
              return r;
            }}
            onNone={canBeNone ? () => onNone(view.id) : undefined}
            onCancel={
              !missing
                ? () => {
                    setEditing(false);
                    onCloseEditor(view.id);
                  }
                : undefined
            }
          />
        ) : null}
      </div>
    </div>
  );
}
