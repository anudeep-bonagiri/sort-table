// The only place the app talks to Gemini. It copies what is printed and picks a chart line from a fixed list. It decides nothing.
// Two different models look at each photo. Code uses the stamp only when both looks give the same date.
// Why two models: asking one model the same thing twice mostly repeats its mistake. The test is in measure/ and docs/PROOF.md.
import { decodeStamp } from "./decode.ts";
import { pickStamp, UNREADABLE } from "./stamp.ts";
import type { Chart } from "./verdict.ts";

// The model names live here and nowhere else. The environment can swap them.
export const MODELS: [string, string] = [process.env.GEMINI_MODEL || "gemini-2.5-flash", process.env.GEMINI_MODEL_2 || "gemini-3.6-flash"];
const NOT_SHOWN = "not_shown";

export const prompt = (chart: Chart) =>
  "This is a photo of food packaging. Find the date stamp or lot code printed on it and copy it, one entry per printed line, top line first. " +
  "Include the words next to it, such as BEST BY, USE BY or EXP. Leave out ingredients, addresses, weights and barcode numbers. " +
  "If a character is hidden, broken or could be two different characters, write ? for that character. Do not work out what it should be. " +
  "If there is no stamp or you cannot read it, return an empty list. " +
  "Then name the food in a few words, only if the photo shows what it is, and pick the line of this chart it belongs to. " +
  `If the photo does not show what the food is, leave the food empty and answer ${NOT_SHOWN}.\n` +
  chart.rows.map((r) => `${r.id}: ${r.section}, ${r.label}${r.examples ? ` (${r.examples})` : ""}`).join("\n");

export interface Read {
  lines: string[]; // what the model copied, line by line
  stamp: string; // the line code picked from them, or UNREADABLE
  food: string;
  row: string | null; // a chart line id, or null when the photo does not show the food
}
export interface DoubleRead {
  reads: [Read, Read];
  agreed: boolean;
  stamp: string | null;
  food: string | null;
  row: string | null; // set only when both looks picked the same chart line
}

export class NotConnected extends Error {}
export class ReaderFailed extends Error {}

export const connected = () => Boolean(process.env.GEMINI_API_KEY);

// Case, spacing, colons and commas do not count. Every other character does.
export const norm = (s: string) => s.toUpperCase().replace(/[:,]/g, " ").replace(/\s+/g, " ").trim();

/** Two looks agree when they give the same text, or two texts that decode to the same kind of date and the same dates. */
export function compare(a: Read, b: Read, today: string): DoubleRead {
  const [sa, sb] = [norm(a.stamp), norm(b.stamp)];
  const real = sa !== "" && sb !== "" && sa !== UNREADABLE && sb !== UNREADABLE;
  const [da, db] = [decodeStamp(a.stamp, today), decodeStamp(b.stamp, today)];
  const sameDates = da.candidates.length > 0 && da.kind === db.kind && da.candidates.map((c) => c.iso).join() === db.candidates.map((c) => c.iso).join();
  const agreed = real && (sa === sb || sameDates);
  return {
    reads: [a, b],
    agreed,
    stamp: agreed ? a.stamp.trim() : null,
    food: agreed ? a.food.trim() || b.food.trim() || null : null,
    row: agreed && a.row === b.row ? a.row : null,
  };
}

// Turn a model's reply text into a read. A reply in the wrong form is a failure, not an empty read.
export function parseReply(text: string, chart: Chart, today: string): Read {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    throw new ReaderFailed("Gemini did not answer in the form asked for.");
  }
  const r = o as { lines?: unknown; food?: unknown; row?: unknown } | null;
  if (!r || !Array.isArray(r.lines) || r.lines.some((l) => typeof l !== "string")) throw new ReaderFailed("Gemini did not answer in the form asked for.");
  const lines = r.lines as string[];
  return {
    lines,
    stamp: pickStamp(lines, today),
    food: typeof r.food === "string" ? r.food : "",
    row: chart.rows.some((x) => x.id === r.row) ? (r.row as string) : null,
  };
}

// One Gemini call: one photo in, one look out.
export async function readOnce(model: string, photo: Uint8Array, mimeType: string, chart: Chart, today: string): Promise<Read> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new NotConnected("Photo read is not connected. GEMINI_API_KEY is not set on the server.");
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt(chart) }, { inline_data: { mime_type: mimeType, data: Buffer.from(photo).toString("base64") } }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              lines: { type: "ARRAY", items: { type: "STRING" } },
              food: { type: "STRING" },
              row: { type: "STRING", enum: [...chart.rows.map((r) => r.id), NOT_SHOWN] },
            },
            required: ["lines", "food", "row"],
          },
          // The newer models think for a long time over a broken stamp. A short look is enough here.
          ...(model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
        },
      }),
      signal: AbortSignal.timeout(40000),
    });
  } catch {
    throw new ReaderFailed("Gemini did not answer in time.");
  }
  const body = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null;
  if (!res.ok) throw new ReaderFailed(`Gemini said HTTP ${res.status}.`);
  const text = body?.candidates?.[0]?.content?.parts?.find((p) => typeof p.text === "string")?.text;
  if (!text) throw new ReaderFailed("Gemini sent back no text for this photo.");
  return parseReply(text, chart, today);
}

// Two looks at the same photo by two models, then the comparison.
export async function readTwice(photo: Uint8Array, mimeType: string, chart: Chart, today: string): Promise<DoubleRead> {
  const [a, b] = await Promise.all(MODELS.map((m) => readOnce(m, photo, mimeType, chart, today)));
  return compare(a, b, today);
}
