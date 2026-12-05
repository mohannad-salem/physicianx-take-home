import { STATUS_FOR_KIND, extractResponse } from "@/lib/ai";

// Thin on purpose (D-017): read the file, call lib/ai, return its answer. The file is never saved.
export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    file = null;
  }
  if (!(file instanceof File)) {
    const body = await extractResponse({ name: "", type: "", bytes: new Uint8Array() });
    return Response.json(body, { status: body.ok ? 200 : STATUS_FOR_KIND[body.error.kind] });
  }
  const body = await extractResponse({
    name: file.name,
    type: file.type,
    bytes: new Uint8Array(await file.arrayBuffer()),
  });
  return Response.json(body, { status: body.ok ? 200 : STATUS_FOR_KIND[body.error.kind] });
}
