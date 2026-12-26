// A photo often shows several printed lines: a best by date, a lot code, a clock time. Code, not the model, picks the line that counts.
// The danger is a pack whose real date is printed in a way the decoder cannot read, next to a newer looking code that it can.
// So a line is only used when nothing else on the pack could be the date.
import { decodeStamp } from "./decode.ts";

export const UNREADABLE = "UNREADABLE";
const ONLY_WORDS = /^[A-Z .:]*\b(BEST|BY|BUY|IF|OR|FREEZE|THRU|THROUGH|BEFORE|USED?|SELL|EXP|EXPIRES|EXPIRY|DATE|PACKED|ON|BB|BBE|PKG|MFG|MFD|PKD)\b[ .:]*$/;
const WORDS = /\b(BEST|USE|SELL|EXP|EXPIRES|EXPIRY|BB|BBE)\b/;
const MONTH = /(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*(?![A-Z])/;
const PATTERN = /\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}|\b\d{1,2}\/\d{2,4}\b|\b20\d\d\b/;

/** Could this line be a date, even one the decoder cannot read? */
function couldBeDate(line: string, today: string): boolean {
  const l = line.toUpperCase();
  if ((WORDS.test(l) && /\d/.test(l)) || MONTH.test(l) || PATTERN.test(l)) return true;
  return (l.match(/\d+/g) ?? []).some((run) => (run.length === 6 || run.length === 8) && decodeStamp(`BEST BY ${run}`, today).candidates.length > 0);
}

/**
 * The one line to decode, or UNREADABLE.
 * A character the model could not see is "?", and one "?" anywhere is enough to stop.
 * A best by, use by or sell by date wins over codes with no words. When lines cannot be told apart they come back joined, which the decoder refuses.
 */
export function pickStamp(lines: string[], today: string): string {
  const clean = lines.map((l) => l.replace(/\bB\. ?B\./gi, "BB ").replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!clean.length || clean.some((l) => l.includes("?") || l.toUpperCase() === UNREADABLE)) return UNREADABLE;
  const joined: string[] = [];
  for (const l of clean) {
    const last = joined[joined.length - 1];
    if (last && ONLY_WORDS.test(last.toUpperCase())) joined[joined.length - 1] = `${last} ${l}`;
    else joined.push(l);
  }
  const all = joined.map((text) => ({ text, d: decodeStamp(text, today) }));
  const read = all.filter((x) => x.d.candidates.length);
  const unread = all.filter((x) => !x.d.candidates.length).map((x) => x.text);
  const stop = joined.join(" ");
  if (unread.some((l) => couldBeDate(l, today))) return stop;
  const named = read.filter((x) => x.d.kind === "best_by" || x.d.kind === "use_by" || x.d.kind === "sell_by");
  // "B.B. 15MAR19" or "ENJOY BY 03/15/19": words this code does not know, in front of a date. That could be the date that counts.
  const unknownWords = read.some((x) => x.d.kind === "unlabelled" && /^[^\d]*[A-Z]/.test(x.text.toUpperCase().replace(MONTH, "")));
  const pool = named.length && !unknownWords ? named : read;
  const meanings = new Set(pool.map((x) => `${x.d.kind} ${x.d.candidates.map((c) => c.iso)}`));
  if (meanings.size !== 1) return stop;
  // A bare code is weak evidence: three more digits anywhere else, clock times aside, are enough to stop it.
  const digits = unread.join(" ").replace(/\d{1,2}:\d{2}(:\d{2})?/g, "").replace(/\D/g, "").length;
  return pool[0].d.code && digits >= 3 ? stop : pool[0].text;
}
