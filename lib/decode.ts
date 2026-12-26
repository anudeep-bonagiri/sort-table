// Date decoder. Spec: docs/DECODER_SPEC.md. Plain code, no AI, no network.
import { fromDayOfYear, iso, MONTHS, parseIso, resolveYearDigit, sayDate, validYmd, daysInMonth, isLeap, WINDOW_YEARS } from "./dates.ts";
import { readFormat, type Format } from "./formats.ts";

export { fromDayOfYear, iso, parseIso, resolveYearDigit, sayDate, validYmd, daysInMonth, isLeap };

export type DateKind = "best_by" | "use_by" | "sell_by" | "pack" | "unlabelled";

export interface Candidate {
  iso: string; // YYYY-MM-DD
  how: string; // plain words: how the digits were read
}

export interface Decoded {
  raw: string;
  kind: DateKind | null;
  kindWords: string | null; // the words found on the label, if any
  candidates: Candidate[]; // oldest first, no duplicates
  old: Candidate[]; // readings that are 11 to 16 years old, oldest first
  digits: string | null; // the digits, when the stamp is nothing but digits
  code: boolean; // read from a maker's code, so the year can be a guess between decades, or the digits a lot number
  format: Format | null; // the rule in lib/formats.ts that read it, if one did
  notes: string[]; // assumptions the screen must show
}

export const KIND_LABEL: Record<DateKind, string> = {
  best_by: "best by date",
  use_by: "use by date",
  sell_by: "sell by date",
  pack: "pack date",
  unlabelled: "printed date",
};

const KIND_WORDS: [RegExp, DateKind][] = [
  [/\b((?:BEST IF USED (?:BY|BEFORE)|BEST (?:BY|BEFORE|BUY)|BBE|BB\/MA|BB)(?: DATE)?)\b[:.]?/, "best_by"],
  [/\b((?:DO NOT USE AFTER|USE (?:(?:BY )?OR FREEZE )?BY|USE THRU|USE THROUGH|EXPIRES(?: ON)?|EXPIRY|EXPIRATION|EXP)(?:\.? DATE)?)\b[:.]?/, "use_by"],
  [/\b(SELL (?:(?:BY )?OR FREEZE )?(?:BY|THRU|THROUGH)(?: DATE)?)\b[:.]?/, "sell_by"],
  [/\b((?:PACKED ON|PACKED|PACKAGED ON|PACKAGED|PACK|PKG|PKD|MFG|MFD|MANUFACTURED ON|MANUFACTURED|MADE ON|CANNED ON|PRODUCED ON|PRODUCED|PRODUCTION|PROD)(?:\.? DATE)?)\b[:.]?/, "pack"],
  [/\b((?:LOT|BATCH)(?: ?(?:CODE|NO|NUMBER))?)\b[ .:#-]*/, "pack"], // a date after "lot" is the day it was made
];
// Canada's two letter months, for English and French: 2027 MA 12 is May 12, 2027. https://inspection.canada.ca/en/food-labels/labelling/consumers/date-labels-food
const CANADA_MONTHS = ["JA", "FE", "MR", "AL", "MA", "JN", "JL", "AU", "SE", "OC", "NO", "DE"];
const CANADA = new RegExp(`(?<![\\dA-Z])(20\\d{2}|\\d{2})[ -]?(${CANADA_MONTHS.join("|")})[ -]?(\\d{2})(?!\\d)`, "g");
const GLUED = /\b(BB|BBE|EXP|PKG|PKD|MFG|MFD)(?=\d)/g; // EXP03/15/27, with no space
const MON = MONTHS.join("|");
// A whole printed date somewhere in a longer line. A 2 digit year after a month name must not run into more digits: "MAR 19 25 193" is March 2019 and a code.
const PRINTED = new RegExp(
  [
    String.raw`\d{4}[-/.]\d{1,2}[-/.]\d{1,2}`,
    String.raw`\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})`,
    String.raw`\d{4} ?(?:${MON})[A-Z]* ?\d{1,2}`,
    String.raw`(?:${MON})[A-Z]*[-/. ]?\d{1,2}[-/. ]\d{4}`,
    String.raw`(?:${MON})[A-Z]*[-/. ]?\d{1,2}[-/. ]\d{2}(?! \d)`,
    String.raw`\d{1,2}[-/. ]?(?:${MON})[A-Z]*[-/. ]?\d{4}`,
    String.raw`(?:${MON})(?!20)\d{4}`,
    String.raw`(?:${MON})[A-Z]*[-/. ]?20\d{2}(?! \d)`,
    String.raw`\d{1,2}[-/.]20\d{2}(?! \d)`,
    String.raw`\d{2}[-/. ]?(?:${MON})[A-Z]*[-/. ]?\d{2}(?! \d)`,
  ].map((r) => `(?<![A-Z0-9]|\\d[-/.])${r}(?![A-Z0-9]|[-/.]\\d)`).join("|"),
  "g",
);
const DATE_LIKE = new RegExp(String.raw`(?:${MON})[A-Z]*(?![A-Z])|\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}|\b20\d\d\b|\b\d{1,2} \d{1,2} \d{2,4}\b`);
/** Text that could be another date, even one this file cannot read. "51-4114" is a dairy plant, "3-19" could be March 2019. */
const couldBeDate = (text: string) =>
  DATE_LIKE.test(text) || [...text.matchAll(/(?<![\d-])(\d{1,2})[-/](\d{4}|\d{2})(?!\d)/g)].some(([, a, b]) => (+a >= 1 && +a <= 12 && (b.length === 2 ? +b <= 40 : /^(19|20)/.test(b))) || (+b >= 1 && +b <= 12 && +a <= 31));

const OLD_YEARS = 16; // readings this far back are kept apart, so a very old pack is never taken for a new one

function twoDigitYear(yy: number): number {
  return 2000 + yy;
}

/** Every date the stamp could mean. First the whole stamp as one date or code, then one printed date among other text, then the makers' formats. */
export function decodeStamp(rawInput: string, today: string): Decoded {
  const raw = rawInput.toUpperCase().replace(/\bB\. ?B\./g, "BB ").replace(CANADA, (_, y, m, d) => `${y} ${MONTHS[CANADA_MONTHS.indexOf(m)]} ${d}`).replace(/\s+/g, " ").trim();
  const whole = decodeWhole(raw, today), lot = /^(LOT|BATCH)/.test(whole.kindWords ?? "");
  if (lot && /^\d+$/.test(whole.body)) whole.code = true; // digits after "lot" may be a count and no date, so someone looks first
  if (whole.candidates.length || !/\d/.test(raw)) return whole;
  const part = onePrintedDate(raw, today);
  if (part) return { ...part, raw };
  // A maker's code has no words with it, or only "packed" words.
  if (whole.kind !== null && whole.kind !== "pack") return whole;
  const code = readFormat(whole.body, today, lot ? "lot" : whole.kind ? "packed" : "");
  if (!code) return whole;
  const ahead = code.dates.some((d) => d.iso > today);
  return {
    ...whole, candidates: unique(code.dates), old: unique(code.old), code: !(ahead && code.format.sure), format: code.format,
    kind: ahead ? "unlabelled" : "pack", // nothing is packed in the future, so a date still ahead is one to use it by
    notes: [`Read the way ${code.format.source} prints it: ${code.format.shape}.`],
  };
}

const unique = (dates: Candidate[]) => dates.filter((c, i) => dates.findIndex((x) => x.iso === c.iso) === i).sort((a, b) => a.iso.localeCompare(b.iso));

/** "BEST BY 05/12/27 L2 14:33 PLANT 7": the date is plain, the rest is not one. Null when there is any doubt which date counts. */
function onePrintedDate(raw: string, today: string): Decoded | null {
  const line = raw.replace(GLUED, "$1 ").replace(/(^|\s)\d{1,2}:\d{2}(:\d{2})?(?=\s|$)/g, " ").replace(/[:,]/g, " ").replace(/\s+/g, " ").trim();
  // Cut the line in front of every "best by", "exp" or "mfg", so each date keeps its own words.
  const cuts = KIND_WORDS.flatMap(([re, kind]) => [...line.matchAll(new RegExp(re.source, "g"))].map((m) => ({ at: m.index, end: m.index + m[0].length, kind })))
    .sort((a, b) => a.at - b.at || b.end - a.end).filter((c, i, all) => !all.slice(0, i).some((p) => c.at < p.end));
  const parts = [{ words: "", kind: null as DateKind | null, text: line.slice(0, cuts[0]?.at ?? line.length) }, ...cuts.map((c, i) => ({ words: line.slice(c.at, c.end), kind: c.kind as DateKind | null, text: line.slice(c.end, cuts[i + 1]?.at ?? line.length) }))];
  const seen: Decoded[] = [];
  for (const p of parts) {
    const dates = [...p.text.matchAll(PRINTED)];
    const rest = p.text.replace(PRINTED, " ").replace(/\s+/g, " ");
    if (dates.length > 1 || couldBeDate(rest) || (rest.match(/(?<!\d)(?:\d{6}|\d{8})(?!\d)/g) ?? []).some((run) => decodeWhole(`BEST BY ${run}`, today).candidates.length)) return null;
    if (!dates.length) {
      if (p.words && p.kind !== "pack" && /\d/.test(p.text)) return null; // "best by" with something after it that is not a plain date
      continue;
    }
    if (p.words && /[A-Z0-9]/.test(p.text.slice(0, dates[0].index))) return null; // the date has to come right after its words
    const d = decodeWhole(`${p.words} ${dates[0][0]}`.trim(), today);
    if (!d.candidates.length) return null;
    seen.push(d);
  }
  const named = seen.filter((d) => d.kind !== "pack" && d.kind !== "unlabelled");
  if (named.length > 1 || (!named.length && seen.length !== 1) || (named.length && seen.some((d) => d.kind === "unlabelled"))) return null;
  return named[0] ?? seen[0];
}

function decodeWhole(raw: string, today: string): Decoded & { body: string } {
  const ty = parseIso(today).y;
  const out: Decoded & { body: string } = { raw, kind: null, kindWords: null, candidates: [], old: [], digits: null, code: false, format: null, notes: [], body: "" };
  if (!raw || raw === "UNREADABLE") return out;

  const spaced = raw.replace(GLUED, "$1 ");
  let body = spaced;
  for (const [re, kind] of KIND_WORDS) {
    const m = re.exec(spaced);
    if (m) {
      out.kind = kind;
      out.kindWords = m[1];
      body = spaced.replace(re, " ");
      break;
    }
  }
  // A clock time next to the code ("4193 23:16") is not part of the date.
  body = body.replace(/(^|\s)\d{1,2}:\d{2}(:\d{2})?(?=\s|$)/g, " ").replace(/[:,]/g, " ").replace(/\s+/g, " ").trim();
  out.body = body;

  if (out.kind === null && /^\d+$/.test(body)) out.digits = body;
  // 6 or 8 bare digits with no words may be a lot number as easily as a date. lib/formats.ts reads them, with more care.
  if (out.digits && (body.length === 6 || body.length === 8)) return out;

  const found: Candidate[] = [];
  const full = (y: number, m: number, d: number, how: string) => {
    if (!validYmd(y, m, d) || y > ty + WINDOW_YEARS || y < ty - OLD_YEARS) return;
    (y < ty - WINDOW_YEARS ? out.old : found).push({ iso: iso(y, m, d), how });
  };
  const monthEnd = (y: number, m: number, how: string) => {
    if (m >= 1 && m <= 12) full(y, m, daysInMonth(y, m), how);
  };

  let m: RegExpExecArray | null;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(body))) {
    full(+m[1], +m[2], +m[3], "year, month, day");
  } else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(body))) {
    const y = m[3].length === 2 ? twoDigitYear(+m[3]) : +m[3];
    if (m[3].length === 2) out.notes.push(`Year ${m[3]} read as ${y}.`);
    full(y, +m[1], +m[2], "month/day/year");
    if (m[1] !== m[2]) full(y, +m[2], +m[1], "day/month/year");
    if (m[3].length === 2 && m[1].length === 2) full(twoDigitYear(+m[1]), +m[2], +m[3], "year/month/day");
  } else if ((m = /^(\d{1,2})[-/.](\d{4})$/.exec(body))) {
    monthEnd(+m[2], +m[1], "month/year, last day of the month");
  } else if ((m = /^([A-Z]{3})[A-Z]*[-/. ]?(\d{1,2})[-/. ](\d{4}|\d{2})$/.exec(body)) && MONTHS.includes(m[1])) {
    if (m[3].length === 2) out.notes.push(`Year ${m[3]} read as ${twoDigitYear(+m[3])}.`);
    full(m[3].length === 2 ? twoDigitYear(+m[3]) : +m[3], MONTHS.indexOf(m[1]) + 1, +m[2], "month name, day, year");
  } else if ((m = /^(\d{1,2})[-/. ]?([A-Z]{3})[A-Z]*[-/. ]?(\d{4})$/.exec(body)) && MONTHS.includes(m[2])) {
    full(+m[3], MONTHS.indexOf(m[2]) + 1, +m[1], "day, month name, year");
  } else if ((m = /^([A-Z]{3})[A-Z]* ?(\d{4})$/.exec(body)) && MONTHS.includes(m[1])) {
    if (/^[A-Z]+\d{4}$/.test(body) && !m[2].startsWith("20")) full(twoDigitYear(+m[2].slice(2)), MONTHS.indexOf(m[1]) + 1, +m[2].slice(0, 2), "month name, day, year"); // OCT1927
    else monthEnd(+m[2], MONTHS.indexOf(m[1]) + 1, "month name and year, last day of the month");
  } else if ((m = /^(\d{2})[-/. ]?([A-Z]{3})[A-Z]*[-/. ]?(\d{2})$/.exec(body)) && MONTHS.includes(m[2])) {
    const mon = MONTHS.indexOf(m[2]) + 1;
    full(twoDigitYear(+m[3]), mon, +m[1], `day ${m[1]}, year 20${m[3]}`);
    if (m[1] !== m[3]) full(twoDigitYear(+m[1]), mon, +m[3], `year 20${m[1]}, day ${m[3]}`);
  } else if ((m = /^(\d{4}) ?([A-Z]{3})[A-Z]* ?(\d{1,2})$/.exec(body)) && MONTHS.includes(m[2])) {
    full(+m[1], MONTHS.indexOf(m[2]) + 1, +m[3], "year, month name, day");
  } else if (out.kind !== null && (m = /^(\d{1,2}) (\d{4})$/.exec(body))) {
    monthEnd(+m[2], +m[1], "month, year, last day of the month");
  } else if (out.kind !== null && (m = /^(\d{2}) (\d{2}) (\d{4})$/.exec(body))) {
    full(+m[3], +m[1], +m[2], "month, day, year");
    full(+m[3], +m[2], +m[1], "day, month, year");
  } else if ((m = (out.kind !== null ? /^(\d{2}) ?(\d{2}) ?(\d{2})$/ : /^(\d{2})(\d{2})(\d{2})$/).exec(body))) {
    const [a, b, c] = [+m[1], +m[2], +m[3]];
    full(twoDigitYear(c), a, b, "6 digits as month, day, year");
    full(twoDigitYear(c), b, a, "6 digits as day, month, year");
    full(twoDigitYear(a), b, c, "6 digits as year, month, day");
  } else if ((m = /^(\d{8})$/.exec(body))) {
    const s = m[1];
    full(+s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8), "8 digits as year, month, day");
    full(+s.slice(4, 8), +s.slice(0, 2), +s.slice(2, 4), "8 digits as month, day, year");
    full(+s.slice(4, 8), +s.slice(2, 4), +s.slice(0, 2), "8 digits as day, month, year");
  } else if (out.kind === null && (m = /^(\d{4,5}|\d{2}[- ]\d{3}|\d{3}[- ]\d{2})$/.exec(body))) {
    out.kind = "pack";
    out.code = true;
    // A gap or a dash says which end holds the year, so only that reading is tried.
    const [gap, s] = [body.search(/[- ]/), m[1].replace(/[- ]/, "")];
    const pack = (year: number | null, doy: number, how: string, note?: string) => {
      if (year === null || year > ty || year <= ty - WINDOW_YEARS) return;
      const date = fromDayOfYear(year, doy);
      if (date === null || date > today) return;
      found.push({ iso: date, how });
      if (note) out.notes.push(note);
    };
    if (s.length === 4) {
      const [y1, d1] = [+s[0], +s.slice(1)];
      const r1 = resolveYearDigit(y1, d1, today);
      pack(r1, d1, `year digit ${y1}, day ${s.slice(1)} of the year`, `Year digit ${y1} read as ${r1}, the most recent one. It could be ten years older.`);
      const [d2, y2] = [+s.slice(0, 3), +s[3]];
      const r2 = resolveYearDigit(y2, d2, today);
      pack(r2, d2, `day ${s.slice(0, 3)} of the year, year digit ${y2}`, `Year digit ${y2} read as ${r2}, the most recent one. It could be ten years older.`);
    } else {
      if (gap !== 3) pack(twoDigitYear(+s.slice(0, 2)), +s.slice(2), `year 20${s.slice(0, 2)}, day ${s.slice(2)} of the year`);
      if (gap !== 2) pack(twoDigitYear(+s.slice(3)), +s.slice(0, 3), `day ${s.slice(0, 3)} of the year, year 20${s.slice(3)}`);
    }
  }

  if ((found.length || out.old.length) && out.kind === null) {
    out.kind = "unlabelled";
    out.notes.push("No words next to the date. Treated like a best by date.");
  }
  // A pack date cannot be in the future.
  const kept = out.kind === "pack" ? found.filter((c) => c.iso <= today) : found;
  const seen = new Set<string>();
  out.candidates = kept
    .filter((c) => (seen.has(c.iso) ? false : (seen.add(c.iso), true)))
    .sort((a, b) => a.iso.localeCompare(b.iso));
  // With no newer reading, the old one is the date.
  if (!out.candidates.length) [out.candidates, out.old] = [out.old, []];
  if (!out.candidates.length) out.notes = [];
  return out;
}
