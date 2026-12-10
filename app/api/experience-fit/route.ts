import { STATUS_FOR_KIND, experienceFitResponse } from "@/lib/ai";
import type { FitRole } from "@/lib/ai/contract";

// Thin on purpose (D-017): read the roles, call lib/ai, return its answer.
export const runtime = "nodejs";

/** Keeps only well-formed roles: a title, an organisation and a list of bullets, all text. */
function readRoles(raw: unknown): FitRole[] {
  if (!Array.isArray(raw)) return [];
  const roles: FitRole[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const { role, organisation, bullets } = item as { role?: unknown; organisation?: unknown; bullets?: unknown };
    if (typeof role !== "string" || typeof organisation !== "string" || !Array.isArray(bullets)) continue;
    roles.push({ role, organisation, bullets: bullets.filter((b): b is string => typeof b === "string") });
  }
  return roles;
}

export async function POST(request: Request): Promise<Response> {
  let roles: FitRole[] = [];
  try {
    const body: unknown = await request.json();
    roles = readRoles(typeof body === "object" && body !== null ? (body as { roles?: unknown }).roles : undefined);
  } catch {
    roles = [];
  }
  const body = await experienceFitResponse(roles);
  return Response.json(body, { status: body.ok ? 200 : STATUS_FOR_KIND[body.error.kind] });
}
