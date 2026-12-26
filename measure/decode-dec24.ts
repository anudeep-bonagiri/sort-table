// The date decoder as it was on December 24, 2026, kept so the 136 code test can be counted again. The page uses lib/decode.ts.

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
  code: boolean; // read as a day-of-year pack code, so the year is a guess between decades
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
  [/\b((?:BEST IF USED (?:BY|BEFORE)|BEST (?:BY|BEFORE)|BBE|BB)(?: DATE)?)\b[:.]?/, "best_by"],
  [/\b((?:DO NOT USE AFTER|USE BY|EXPIRES|EXPIRY|EXP)(?: DATE)?)\b[:.]?/, "use_by"],
  [/\b(SELL BY(?: DATE)?)\b[:.]?/, "sell_by"],
  [/\b((?:PACKED ON|PACKED|PACK|PKD|MFG|MFD)(?: DATE)?)\b[:.]?/, "pack"],
];

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WINDOW_YEARS = 10;
const OLD_YEARS = 16; // readings this far back are kept apart, so a very old pack is never taken for a new one

export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

export function iso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseIso(s: string): { y: number; m: number; d: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m || !validYmd(+m[1], +m[2], +m[3])) throw new Error(`Not a date: ${s}`);
  return { y: +m[1], m: +m[2], d: +m[3] };
}

export function validYmd(y: number, m: number, d: number): boolean {
  return Number.isInteger(y) && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function sayDate(s: string): string {
  const { y, m, d } = parseIso(s);
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

/** Day of year to a date. Returns null when the year does not have that day. */
export function fromDayOfYear(y: number, doy: number): string | null {
  if (!Number.isInteger(doy) || doy < 1 || doy > (isLeap(y) ? 366 : 365)) return null;
  let m = 1;
  let left = doy;
  while (left > daysInMonth(y, m)) {
    left -= daysInMonth(y, m);
    m++;
  }
  return iso(y, m, left);
}

/** The most recent year ending in `digit`, among the 10 years ending this year, whose day `doy` is not after today. */
export function resolveYearDigit(digit: number, doy: number, today: string): number | null {
  const ty = parseIso(today).y;
  for (let y = ty; y > ty - WINDOW_YEARS; y--) {
    if (y % 10 !== digit) continue;
    const date = fromDayOfYear(y, doy);
    // The year matched. If it has no such day, or the day is still ahead, there is no reading.
    return date !== null && date <= today ? y : null;
  }
  return null;
}

function twoDigitYear(yy: number): number {
  return 2000 + yy;
}

export function decodeStamp(rawInput: string, today: string): Decoded {
  const ty = parseIso(today).y;
  const raw = rawInput.toUpperCase().replace(/\s+/g, " ").trim();
  const out: Decoded = { raw, kind: null, kindWords: null, candidates: [], old: [], digits: null, code: false, notes: [] };
  if (!raw || raw === "UNREADABLE") return out;

  let body = raw;
  for (const [re, kind] of KIND_WORDS) {
    const m = re.exec(raw);
    if (m) {
      out.kind = kind;
      out.kindWords = m[1];
      body = raw.replace(re, " ");
      break;
    }
  }
  // A clock time next to the code ("4193 23:16") is not part of the date.
  body = body.replace(/(^|\s)\d{1,2}:\d{2}(:\d{2})?(?=\s|$)/g, " ").replace(/[:,]/g, " ").replace(/\s+/g, " ").trim();

  if (out.kind === null && /^\d+$/.test(body)) out.digits = body;
  // 6 or 8 bare digits with no words may be a lot number as easily as a date, so no date is offered.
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
    monthEnd(+m[2], MONTHS.indexOf(m[1]) + 1, "month name and year, last day of the month");
  } else if ((m = /^(\d{2})[-/. ]?([A-Z]{3})[A-Z]*[-/. ]?(\d{2})$/.exec(body)) && MONTHS.includes(m[2])) {
    const mon = MONTHS.indexOf(m[2]) + 1;
    full(twoDigitYear(+m[3]), mon, +m[1], `day ${m[1]}, year 20${m[3]}`);
    if (m[1] !== m[3]) full(twoDigitYear(+m[1]), mon, +m[3], `year 20${m[1]}, day ${m[3]}`);
  } else if ((m = /^(\d{2})(\d{2})(\d{2})$/.exec(body))) {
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
