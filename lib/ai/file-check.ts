// Checks a chosen file in the browser before any call (criteria 2 and 3). Browser-safe: no server code.

import { MAX_FILE_BYTES, type CvErrorKind } from "./contract";

export type CvFileType = "pdf" | "txt" | "other";

/** What kind of CV file this is, from its extension first and its declared type second. */
export function cvFileType(file: { name: string; type: string }): CvFileType {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  if (name.endsWith(".txt") || file.type === "text/plain") return "txt";
  return "other";
}

/** The refusal for a file that must not be sent, or null when it may go. Type is checked before size. */
export function refuseFile(file: { name: string; type: string; size: number }): CvErrorKind | null {
  if (cvFileType(file) === "other") return "wrong_type";
  if (file.size > MAX_FILE_BYTES) return "too_big";
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
