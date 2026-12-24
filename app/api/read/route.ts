import { connected, readTwice, NotConnected } from "../../../lib/reader.ts";
import { makeLimiter } from "../../../lib/limit.ts";
import { CHARTS } from "../../../lib/charts.ts";

// Gemini takes these. Anything else is refused before a call is made.
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_BYTES = 15 * 1024 * 1024;

// Each photo costs two Gemini calls, so one visitor gets 20 photos in 10 minutes.
const allow = makeLimiter(20, 10 * 60 * 1000);

const say = (status: number, error: string) => Response.json({ error }, { status });

// The key is looked up on each request, never at build time.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// GET says only whether a key is set, so the page knows whether to draw the photo button. It never sends the key and makes no Gemini call.
export function GET() {
  return Response.json({ connected: connected() });
}

// POST a form with "photo", and if wanted "chart" (a chart id) and "today" (the visitor's date). Answers two looks, and the stamp only when they agree.
export async function POST(req: Request) {
  if (!connected()) return say(503, "Photo read is not connected. GEMINI_API_KEY is not set on the server.");
  const who = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!allow(who)) return say(429, "That is a lot of photos. Try again in 10 minutes.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 100_000) return say(413, "That photo is too big. Send one under 15 MB.");
  const form = await req.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!photo || typeof photo === "string" || photo.size === 0) return say(400, 'Send one photo as form field "photo".');
  if (!TYPES.includes(photo.type)) return say(415, "That file is not a photo. Send a JPEG, PNG, WebP or HEIC.");
  if (photo.size > MAX_BYTES) return say(413, "That photo is too big. Send one under 15 MB.");
  const chart = CHARTS.find((c) => c.id === form?.get("chart")) ?? CHARTS[0];
  const sent = String(form?.get("today") ?? "");
  const today = /^\d{4}-\d{2}-\d{2}$/.test(sent) && !Number.isNaN(Date.parse(sent)) ? sent : new Date().toISOString().slice(0, 10);
  try {
    return Response.json(await readTwice(new Uint8Array(await photo.arrayBuffer()), photo.type, chart, today));
  } catch (e) {
    if (e instanceof NotConnected) return say(503, e.message);
    return say(502, e instanceof Error ? e.message : "The photo could not be read.");
  }
}
