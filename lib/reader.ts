// The only place the app talks to Gemini. Gemini copies the stamp and names the food. It decides nothing.
// Each photo is read twice. Code uses the stamp only when both reads match.

// The model name lives here and nowhere else. GEMINI_MODEL in the environment swaps it.
export const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const PROMPT =
  "Copy the date stamp exactly as printed. If you cannot read it, say UNREADABLE. " +
  'Also name the food type in a few words. Reply as JSON: {"stamp": "...", "food": "..."}';

export type Read = { stamp: string; food: string };
export type DoubleRead = { reads: [Read, Read]; agreed: boolean; stamp: string | null; food: string | null };

export class NotConnected extends Error {}
export class ReaderFailed extends Error {}

export const connected = () => Boolean(process.env.GEMINI_API_KEY);

// Case and spacing do not count. Everything else does.
export const norm = (s: string) => s.toUpperCase().replace(/\s+/g, " ").trim();

// Two reads agree when they are the same text and that text is a real read.
export function compare(a: Read, b: Read): DoubleRead {
  const sa = norm(a.stamp);
  const agreed = sa !== "" && sa !== "UNREADABLE" && sa === norm(b.stamp);
  return { reads: [a, b], agreed, stamp: agreed ? a.stamp.trim() : null, food: agreed ? a.food.trim() || b.food.trim() || null : null };
}

// Turn the model's reply text into a read. A reply with no stamp text is a failure, not an empty read.
export function parseReply(text: string): Read {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    throw new ReaderFailed("Gemini did not answer in the form asked for.");
  }
  const r = o as { stamp?: unknown; food?: unknown } | null;
  if (!r || typeof r.stamp !== "string") throw new ReaderFailed("Gemini did not answer in the form asked for.");
  return { stamp: r.stamp, food: typeof r.food === "string" ? r.food : "" };
}

// One Gemini call: one photo in, one read out.
export async function readOnce(photo: Uint8Array, mimeType: string): Promise<Read> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new NotConnected("Photo read is not connected. GEMINI_API_KEY is not set on the server.");
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: Buffer.from(photo).toString("base64") } }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: { type: "OBJECT", properties: { stamp: { type: "STRING" }, food: { type: "STRING" } }, required: ["stamp", "food"] },
        },
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new ReaderFailed("Gemini did not answer in time.");
  }
  const body = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null;
  if (!res.ok) throw new ReaderFailed(`Gemini said HTTP ${res.status}.`);
  const text = body?.candidates?.[0]?.content?.parts?.find((p) => typeof p.text === "string")?.text;
  if (!text) throw new ReaderFailed("Gemini sent back no text for this photo.");
  return parseReply(text);
}

// Two separate reads of the same photo, then the comparison.
export async function readTwice(photo: Uint8Array, mimeType: string): Promise<DoubleRead> {
  const [a, b] = await Promise.all([readOnce(photo, mimeType), readOnce(photo, mimeType)]);
  return compare(a, b);
}
