import { STATUS_FOR_KIND, experienceFitResponse } from "@/lib/ai";

// Thin on purpose (D-017): read the bullets, call lib/ai, return its answer.
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  let bullets: string[] = [];
  try {
    const body: unknown = await request.json();
    const raw = typeof body === "object" && body !== null ? (body as { bullets?: unknown }).bullets : undefined;
    if (Array.isArray(raw)) bullets = raw.filter((b): b is string => typeof b === "string");
  } catch {
    bullets = [];
  }
  const body = await experienceFitResponse(bullets);
  return Response.json(body, { status: body.ok ? 200 : STATUS_FOR_KIND[body.error.kind] });
}
