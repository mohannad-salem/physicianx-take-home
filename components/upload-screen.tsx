"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { ERROR_COPY, type CvErrorKind, type ExtractResponse } from "@/lib/ai/contract";
import { cvFileType, formatSize, refuseFile } from "@/lib/ai/file-check";
import { summarise, type Profile } from "@/lib/profile";

const STEPS = ["Reading your CV", "Pulling out your training and licences", "Checking what's unclear"];
// The server gives no progress, so the steps follow the clock: the first is done after 2 s, the second after 7 s.
const STEP_AT = [2, 7];
const RETRYABLE: CvErrorKind[] = ["no_key", "free_limit", "gemini_busy", "cannot_reach_gemini", "incomplete_answer"];

type State =
  | { kind: "idle" }
  | { kind: "reading"; name: string; size: number }
  | { kind: "error"; error: CvErrorKind; fileName: string; fileSize: number };

/** Turns `GEMINI_API_KEY` and `.env.local` in a message into code chips, as in the mockup. */
function withCode(text: string): ReactNode[] {
  return text.split(/(GEMINI_API_KEY|\.env\.local)/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

function messageFor(kind: CvErrorKind, fileName: string, fileSize: number): string {
  if (kind === "wrong_type") return `“${fileName}” isn't a PDF or a .txt file.`;
  if (kind === "too_big") return `“${fileName}” is ${formatSize(fileSize)}, over the 5 MB limit.`;
  return ERROR_COPY[kind].message;
}

function wholeSeconds(ms: number): number {
  return Math.max(0, Math.round(ms / 1000));
}

/**
 * The upload screen: the drop box, the reading steps and every error (D-026, D-027). The file is
 * kept only in page memory (a ref) until reading succeeds or another file is picked (criterion 5).
 */
export function UploadScreen({ onRead }: { onRead: (profile: Profile, seconds: number) => void }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [over, setOver] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const file = useRef<File | null>(null);
  const busy = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const reading = state.kind === "reading";

  useEffect(() => {
    if (!reading) return;
    const started = Date.now();
    const timer = setInterval(() => setSeconds(wholeSeconds(Date.now() - started)), 500);
    return () => clearInterval(timer);
  }, [reading]);

  function fail(error: CvErrorKind, f: File, took: number) {
    track("cv_extracted", { success: false, fileType: cvFileType(f), seconds: took, errorKind: error });
    setState({ kind: "error", error, fileName: f.name, fileSize: f.size });
  }

  async function read(f: File) {
    if (busy.current) return; // a second upload can't start while one is running
    const refused = refuseFile(f);
    if (refused) {
      file.current = null; // refused in the browser, before any call
      fail(refused, f, 0);
      return;
    }
    busy.current = true;
    file.current = f;
    setSeconds(0);
    setState({ kind: "reading", name: f.name, size: f.size });
    const started = Date.now();
    try {
      const form = new FormData();
      form.set("file", f);
      let body: ExtractResponse | null = null;
      try {
        const res = await fetch("/api/extract", { method: "POST", body: form });
        body = (await res.json()) as ExtractResponse;
      } catch (e) {
        // fetch itself failing is "can't reach"; an answer that isn't JSON is an incomplete one
        const unreachable = e instanceof TypeError;
        fail(unreachable ? "cannot_reach_gemini" : "incomplete_answer", f, wholeSeconds(Date.now() - started));
        return;
      }
      const took = wholeSeconds(Date.now() - started);
      if (!body || body.ok !== true) {
        const kind = body && body.ok === false && body.error.kind in ERROR_COPY ? body.error.kind : "incomplete_answer";
        if (!RETRYABLE.includes(kind)) file.current = null;
        fail(kind, f, took);
        return;
      }
      const { toCheck, missing } = summarise(body.profile);
      track("cv_extracted", { success: true, fileType: cvFileType(f), seconds: took, toCheck, missing });
      file.current = null; // reading succeeded: the file is dropped
      onRead(body.profile, took);
    } finally {
      busy.current = false;
    }
  }

  function choose(list: FileList | null) {
    const f = list?.[0];
    if (input.current) input.current.value = ""; // so choosing the same file again still fires
    if (f) void read(f);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault(); // the browser must never open a dropped file itself
    setOver(false);
    if (!reading) choose(e.dataTransfer.files);
  }

  const error = state.kind === "error" ? state : null;
  const retry = error && RETRYABLE.includes(error.error);
  const pickLabel = !error ? "Choose a file" : retry ? "Choose another file" : error.error === "not_a_physician_cv" ? "Choose another file" : "Choose a file";

  return (
    <div className="mx-auto w-full max-w-[1300px] px-5 pb-10 max-[900px]:px-0">
      <div
        className="frame"
        onDragOver={(e) => {
          e.preventDefault();
          if (!reading) setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={onDrop}
      >
        <div className="w-full max-w-[560px]">
          <span className="label-pill">Your CV</span>
          <h1 className="mb-2 mt-3.5 text-[40px] font-extralight leading-[1.1] tracking-[0.01em] max-[900px]:text-[32px]">
            Start with your CV
          </h1>
          <p className="mb-[26px] max-w-[46ch] text-[15px] text-muted">
            We read it, fill in your profile, and show how you fit 12 jobs. You check anything we weren&apos;t sure about.
          </p>

          <input
            ref={input}
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            hidden
            data-testid="file-input"
            onChange={(e) => choose(e.target.files)}
          />

          {reading ? (
            <div>
              <div className="file" role="status">
                <span className="font-mono text-[12.5px] [overflow-wrap:anywhere]">{state.name}</span>
                <span className="font-mono text-[12px] text-muted">{formatSize(state.size)}</span>
                <span className="flex-1" />
                <span className="font-mono text-[12px] tabular-nums text-muted" aria-label={`${seconds} seconds so far`}>
                  {seconds} s
                </span>
              </div>
              <div className="steps" aria-live="polite">
                {STEPS.map((label, i) => {
                  const done = i < STEP_AT.length && seconds >= STEP_AT[i];
                  const doneBefore = i === 0 || seconds >= STEP_AT[i - 1];
                  const cls = done ? "done" : doneBefore ? "now" : "wait";
                  return (
                    <div key={label} className={`step ${cls}`}>
                      <span className="ic" aria-hidden="true">{done ? "✓" : "·"}</span>
                      <div>
                        {label}
                        <span className="sr-only">{done ? ", done" : doneBefore ? ", in progress" : ", waiting"}</span>
                        <div className="bar" aria-hidden="true"><i /></div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3.5 text-[13.5px] text-muted">Next, you&apos;ll see your profile with anything to check marked.</p>
            </div>
          ) : (
            <div>
              <div
                className={`drop${over ? " over" : ""}`}
                role="button"
                tabIndex={0}
                aria-label="Choose a CV file, PDF or .txt"
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    input.current?.click();
                  }
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="34"
                  height="34"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="text-accent-text"
                >
                  <path d="M12 15V4" />
                  <path d="M7.5 8.5 12 4l4.5 4.5" />
                  <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
                </svg>
                <span>{over ? "Drop to read it" : error ? "Drop another file here" : "Drop your CV here"}</span>
                <button
                  type="button"
                  className={`pill ${retry ? "glass" : "main"}`}
                  onClick={() => input.current?.click()}
                >
                  {pickLabel}
                </button>
              </div>
              <p className="fine">PDF or .txt, up to 5 MB · Sent once to Google Gemini to read it · Never saved</p>
            </div>
          )}

          {error ? (
            <div className="err" role="alert">
              <span className="tag">{ERROR_COPY[error.error].tag}</span>
              <p className="m-0 text-[14.5px]">{messageFor(error.error, error.fileName, error.fileSize)}</p>
              <p className="mt-1 text-[13.5px] text-muted">{withCode(ERROR_COPY[error.error].how)}</p>
              {retry ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="pill main sm"
                    onClick={() => file.current && void read(file.current)}
                  >
                    Try again
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
