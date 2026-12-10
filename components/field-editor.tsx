"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  blankRow,
  clearDraft,
  draftFor,
  loadDraft,
  saveDraft,
  yesNoOptions,
  type Column,
  type Draft,
  type Option,
  type RowSpec,
} from "@/lib/profile";
import type { ApplyResult, Profile } from "@/lib/profile";

// One editor for every kind of field. What a value looks like is decided in lib/profile/editors;
// this only draws the inputs and passes what was typed to applyDraft.

const input =
  "min-h-11 w-full rounded-[10px] border border-line bg-surface-2 px-3 py-2 text-[14px] text-ink";

function Select({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: readonly Option[]; onChange: (v: string) => void }) {
  return (
    <select id={id} aria-label={label} className={input} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function ColumnInput({ idPrefix, col, value, onChange }: { idPrefix: string; col: Column; value: string; onChange: (v: string) => void }) {
  const id = `${idPrefix}-${col.key}`;
  return (
    <label htmlFor={id} className="block text-[12px] text-muted">
      {col.label}
      {col.type === "select" ? (
        <Select id={id} label={col.label} value={value} options={col.options ?? []} onChange={onChange} />
      ) : col.type === "bool" ? (
        <Select id={id} label={col.label} value={value || "no"} options={yesNoOptions()} onChange={onChange} />
      ) : col.type === "lines" ? (
        <textarea id={id} className={`${input} min-h-24`} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          id={id}
          className={input}
          type="text"
          inputMode={col.type === "number" ? "numeric" : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

export function FieldEditor({
  profile,
  spec,
  onSave,
  onNone,
  onCancel,
}: {
  profile: Profile;
  spec: RowSpec;
  /** Applies the draft to the newest profile and says whether it worked. */
  onSave: (draft: Draft) => ApplyResult;
  /** Present when the field can truly be empty: the explicit answer "None" (D-013). */
  onNone?: () => void;
  onCancel?: () => void;
}) {
  const e = spec.editor;
  const [draft, setDraft] = useState<Draft>(() => {
    // Unsaved typing from before a refresh comes back first (criterion 18).
    const kept = loadDraft(localStorage, spec.id);
    if (kept !== null) return kept;
    const d = draftFor(profile, spec);
    if ((e.kind === "items" || e.kind === "objects") && Array.isArray(d) && d.length === 0) return [blankRow(e.columns)];
    return d;
  });
  const latest = useRef(draft);
  /** Every change is kept in localStorage as it is typed, until saved or cancelled. */
  const update = (next: Draft | ((d: Draft) => Draft)) => {
    const value = typeof next === "function" ? next(latest.current) : next;
    latest.current = value;
    setDraft(value);
    saveDraft(localStorage, spec.id, value);
  };
  const [error, setError] = useState<string | null>(null);
  const id = `edit-${spec.id}`;

  function submit(ev: FormEvent) {
    ev.preventDefault();
    const r = onSave(draft);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    clearDraft(localStorage, spec.id);
  }

  const setRow = (i: number, key: string, v: string) =>
    update((d) => (d as Record<string, string>[]).map((r, j) => (j === i ? { ...r, [key]: v } : r)));

  let body;
  if (e.kind === "text" || e.kind === "codes") {
    body = (
      <input
        id={id}
        aria-label={spec.label}
        className={input}
        type="text"
        placeholder={e.kind === "codes" ? "e.g. NJ, PA, New York" : undefined}
        value={draft as string}
        onChange={(ev) => update(ev.target.value)}
      />
    );
  } else if (e.kind === "choice") {
    body = <Select id={id} label={spec.label} value={(draft as string) || ""} options={[{ value: "", label: "Choose…" }, ...e.options]} onChange={update} />;
  } else if (e.kind === "bool") {
    body = <Select id={id} label={spec.label} value={(draft as string) || ""} options={[{ value: "", label: "Choose…" }, ...yesNoOptions()]} onChange={update} />;
  } else if (e.kind === "multi") {
    const picked = draft as string[];
    body = (
      <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend className="sr-only">{spec.label}</legend>
        {e.options.map((o) => (
          <label key={o.value} className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface-2 px-3 text-[13.5px]">
            <input
              type="checkbox"
              checked={picked.includes(o.value)}
              onChange={(ev) => update(ev.target.checked ? [...picked, o.value] : picked.filter((p) => p !== o.value))}
            />
            {o.label}
          </label>
        ))}
      </fieldset>
    );
  } else if (e.kind === "object") {
    const rec = draft as Record<string, string>;
    body = (
      <div className="grid gap-2 sm:grid-cols-2">
        {e.columns.map((c) => (
          <ColumnInput key={c.key} idPrefix={id} col={c} value={rec[c.key] ?? ""} onChange={(v) => update({ ...rec, [c.key]: v })} />
        ))}
      </div>
    );
  } else if (e.kind === "items" || e.kind === "objects") {
    const rows = draft as Record<string, string>[];
    body = (
      <div className="grid gap-3">
        {rows.map((rec, i) => (
          <div key={i} className="grid gap-2 rounded-[14px] border border-line p-3 sm:grid-cols-2">
            {e.columns.map((c) => (
              <ColumnInput key={c.key} idPrefix={`${id}-${i}`} col={c} value={rec[c.key] ?? ""} onChange={(v) => setRow(i, c.key, v)} />
            ))}
            <div>
              <button type="button" className="pill glass sm" onClick={() => update(rows.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          </div>
        ))}
        <div>
          <button type="button" className="pill glass sm" onClick={() => update([...rows, blankRow(e.columns)])}>
            Add another
          </button>
        </div>
      </div>
    );
  } else {
    return null;
  }

  return (
    <form onSubmit={submit} className="mt-2 grid gap-2" aria-label={`Edit ${spec.label}`}>
      {body}
      {error ? (
        <p role="alert" className="m-0 text-[13px] text-missing">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="pill main sm">
          Save
        </button>
        {onNone ? (
          <button type="button" className="pill glass sm" onClick={() => {
              clearDraft(localStorage, spec.id);
              onNone();
            }}>
            None
          </button>
        ) : null}
        {onCancel ? (
          <button type="button" className="pill glass sm" onClick={() => {
              clearDraft(localStorage, spec.id);
              onCancel();
            }}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
