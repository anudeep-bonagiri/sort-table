// A photo often shows several printed lines: a best by date, a lot code, a clock time. Code, not the model, picks the line that counts.
import { decodeStamp } from "./decode.ts";

export const UNREADABLE = "UNREADABLE";
const ONLY_WORDS = /^[A-Z .:]*\b(BEST|BY|BEFORE|USED?|SELL|EXP|EXPIRES|EXPIRY|DATE|PACKED|ON|BB|BBE|MFG|MFD|PKD)\b[ .:]*$/;
const DATE_LIKE = /\b(BEST|USE|SELL|EXP|EXPIRES|EXPIRY|BB|BBE)\b|\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\b|\b\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}\b|\b\d{1,2}\/\d{2,4}\b/;

/**
 * The one line to decode, or UNREADABLE.
 * A character the model could not see is "?", and one "?" anywhere is enough to stop.
 * A best by, use by or sell by date wins over codes with no words. Two different dates with nothing to choose between them come back joined, which the decoder refuses.
 */
export function pickStamp(lines: string[], today: string): string {
  const clean = lines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!clean.length || clean.some((l) => l.includes("?") || l.toUpperCase() === UNREADABLE)) return UNREADABLE;
  const joined: string[] = [];
  for (const l of clean) {
    const last = joined[joined.length - 1];
    if (last && ONLY_WORDS.test(last.toUpperCase())) joined[joined.length - 1] = `${last} ${l}`;
    else joined.push(l);
  }
  const read = joined.map((text) => ({ text, d: decodeStamp(text, today) })).filter((x) => x.d.candidates.length);
  // A line that looks like a date but does not decode may be the real one. Then no other line may stand in for it.
  const unread = joined.some((l) => DATE_LIKE.test(l.toUpperCase()) && /\d/.test(l) && !decodeStamp(l, today).candidates.length);
  if (unread) return joined.join(" ");
  const named = read.filter((x) => x.d.kind === "best_by" || x.d.kind === "use_by" || x.d.kind === "sell_by");
  const pool = named.length ? named : read;
  const meanings = new Set(pool.map((x) => `${x.d.kind} ${x.d.candidates.map((c) => c.iso)}`));
  return meanings.size === 1 ? pool[0].text : joined.join(" ");
}
