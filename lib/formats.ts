// Codes that carry more than a date: a plant letter, a line number, a batch. Every rule here was printed by at least two makers in public
// notices, and no notice in the practice codes goes against it. One of them is linked beside it. A rule gives every date its digits could be,
// not the likeliest one, and only dates from the last ten years.
// Left out on purpose, because a test on fresh codes caught them giving wrong dates or only one maker uses them: a letter and 4 digits,
// a letter for the month, 7 or 9 digits in a row, 4 digits and a dash, and a day of the year with no year.
import { fromDayOfYear, iso, MONTHS, resolveYearDigit, validYmd, WINDOW_YEARS } from "./dates.ts";

export interface FormatDate { iso: string; how: string }
export interface Format {
  id: string;
  shape: string; // plain words, for the page and the spec
  example: string;
  source: string; // who printed or published it
  url: string;
  yearDigit: boolean; // one digit for the year, so the same code comes back every ten years
  sure: boolean; // a month name is spelled out, so it cannot be a plain lot number
  test: RegExp;
  read: (m: RegExpExecArray, today: string) => FormatDate[];
}

const fda = (recall: string) => `https://api.fda.gov/food/enforcement.json?search=recall_number:%22${recall}%22`;
const MON = MONTHS.join("|");
const yy = (s: string) => 2000 + +s;
const day = (year: number | null, doy: string, how: string): FormatDate[] => {
  const date = year === null ? null : fromDayOfYear(year, +doy);
  return date ? [{ iso: date, how }] : [];
};
const full = (year: number, month: number, d: number, how: string): FormatDate[] => (validYmd(year, month, d) ? [{ iso: iso(year, month, d), how }] : []);

/** One digit for the year fits any lot number too easily, so a date read that way has to be from the last 3 years, the longest limit on the chart. */
const recent = (date: string, today: string) => date >= `${+today.slice(0, 4) - 3}${today.slice(4)}`;

export const FORMATS: Format[] = [
  {
    id: "five", yearDigit: false, sure: false, shape: "5 digits for the year and the day of the year, with a plant, a line or the word lot around them", example: "B25127", source: "Peak Cocktails", url: fda("H-0203-2025"),
    test: /^((?:[A-Z0-9]{0,8}[A-Z][ .-]?|\d{1,3} )?)(\d{5})(?:[ -]?([A-Z][A-Z0-9]{0,3}))?$/,
    read: ([, before, s, after], today) => [
      ...day(yy(s.slice(0, 2)), s.slice(2), `year 20${s.slice(0, 2)}, day ${s.slice(2)} of the year`),
      ...day(yy(s.slice(3)), s.slice(0, 3), `day ${s.slice(0, 3)} of the year, year 20${s.slice(3)}`),
      // Cucina Fresca (F-2359-2012) puts the shift first: 11002A is shift 1, day 100, year 2.
      ...(!before && after && /^[1-3]/.test(s) ? day(resolveYearDigit(+s[4], +s.slice(1, 4), today), s.slice(1, 4), `shift ${s[0]}, day ${s.slice(1, 4)} of the year, year digit ${s[4]}`) : []).filter((d) => recent(d.iso, today)),
    ],
  },
  {
    id: "four", yearDigit: true, sure: false, shape: "4 digits for the year and the day of the year, with a plant or line after them", example: "3269KT70", source: "Kellogg (Pringles)", url: fda("F-1476-2014"),
    test: /^(\d{4})-?([A-Z][A-Z0-9]{0,4})$/,
    read: ([, s], today) => [
      ...day(resolveYearDigit(+s[0], +s.slice(1), today), s.slice(1), `year digit ${s[0]}, day ${s.slice(1)} of the year`),
      // Harry & David (F-0145-2013, F-0561-2013) print the day first: DDDYM.
      ...day(resolveYearDigit(+s[3], +s.slice(0, 3), today), s.slice(0, 3), `day ${s.slice(0, 3)} of the year, year digit ${s[3]}`),
    ],
  },
  {
    id: "six", yearDigit: false, sure: false, shape: "6 digits as month, day, year or as year, month, day, alone or with a plant or a batch", example: "030122-50029", source: "Cascade International Foods", url: fda("F-0984-2023"),
    test: /^([A-Z]{1,3})?(\d{2})(\d{2})(\d{2})(-\d{1,6}|[ -]?[A-Z][A-Z0-9]{0,3})?$/,
    read: ([, before, a, b, c, after]) => {
      const mdy = full(yy(c), +a, +b, "6 digits as month, day, year");
      // CV East (F-0481-2017) prints the year first. With a letter beside it, 6 digits that only fit year first are too often a serial number.
      const ymd = full(yy(a), +b, +c, "6 digits as year, month, day");
      const letter = before || (after && !after.startsWith("-"));
      if (!mdy.length && letter) return [];
      return [...mdy, ...full(yy(c), +b, +a, "6 digits as day, month, year"), ...ymd];
    },
  },
  {
    id: "eight", yearDigit: false, sure: false, shape: "8 digits as a date, alone or with a letter", example: "20250710", source: "Super World Trading", url: fda("H-0643-2026"),
    test: /^(?:[A-Z]{1,3})?(\d{2})(\d{2})(\d{2})(\d{2})(?:[ -]?[A-Z][A-Z0-9]{0,3})?$/,
    read: ([, a, b, c, d]) => [
      ...full(+(a + b), +c, +d, "8 digits as year, month, day"),
      ...full(+(c + d), +a, +b, "8 digits as month, day, year"),
      ...full(+(c + d), +b, +a, "8 digits as day, month, year"),
    ],
  },
  {
    id: "month", yearDigit: false, sure: true, shape: "a month name run together with the day, the year and a plant or line", example: "420AUG071703", source: "J R Simplot", url: fda("F-3577-2017"),
    test: new RegExp(`^(?:(?:[A-Z]{1,3}|\\d{3})?(${MON})(\\d{2})(\\d{2})(?:\\d{2}|[A-Z][A-Z0-9/]*)?|\\d{3} (${MON}) (\\d{2}) (\\d{2}) \\d{1,2})$`),
    read: (m) => full(yy(m[3] ?? m[6]), MONTHS.indexOf(m[1] ?? m[4]) + 1, +(m[2] ?? m[5]), "month name, day, year"),
  },
];

/**
 * Every date a known maker format gives for this code, or null when no format fits. "old" holds readings 10 to 16 years back, kept apart.
 * "after" says which words stood in front. 6 or 8 digits and month names can also be a best by date, so those may lie up to 3 years ahead. A day of the year is always the day it was packed.
 */
export function readFormat(body: string, today: string, after: "lot" | "packed" | "" = ""): { format: Format; dates: FormatDate[]; old: FormatDate[] } | null {
  const ty = +today.slice(0, 4), year = (d: FormatDate) => +d.iso.slice(0, 4);
  for (const format of FORMATS) {
    const m = after === "lot" && format.id === "four" ? null : format.test.exec(body); // 4 digits after the word LOT are too often a plain count
    if (!m) continue;
    const all = format.read(m, today);
    const last = after === "packed" || format.id === "five" || format.id === "four" ? today : `${ty + 3}${today.slice(4)}`;
    const dates = all.filter((d) => year(d) > ty - WINDOW_YEARS && d.iso <= last);
    if (format.yearDigit && !dates.some((d) => recent(d.iso, today))) continue;
    if (dates.length) return { format, dates, old: all.filter((d) => year(d) <= ty - WINDOW_YEARS && year(d) >= ty - 16) };
  }
  return null;
}
