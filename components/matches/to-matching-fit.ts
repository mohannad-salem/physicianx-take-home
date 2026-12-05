import type { ExperienceFit as HookFit } from "@/lib/experience-fit";
import type { ExperienceFit as MatchingFit } from "@/lib/matching";

/**
 * Hands the hook's answer to lib/matching, the one place the profile and the AI part meet (D-018).
 * "idle" (no experience bullets to ask about) counts as unavailable, so the rules part scales to 100.
 * The hook has already dropped dismissed and already-applied adjustments.
 */
export function toMatchingFit(fit: Pick<HookFit, "status" | "result" | "adjustments">): MatchingFit {
  const status = fit.status === "ready" ? "ready" : fit.status === "updating" ? "updating" : "unavailable";
  return { status, perJob: fit.result?.perJob ?? [], adjustments: fit.adjustments };
}
