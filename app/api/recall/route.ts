import { findRecalls } from "../../../lib/recall.ts";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  try {
    return Response.json(await findRecalls(p.get("brand") ?? "", p.get("product") ?? "", p.get("baby") === "1"));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "FDA data could not be read." }, { status: 502 });
  }
}
