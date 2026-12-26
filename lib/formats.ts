// Codes that carry more than a date: a plant letter, a line number, a batch. Every rule here was printed by a maker in a public notice,
// which is linked beside it. A rule gives every date its digits could be, not the likeliest one, and only dates from the last ten years.
// Left out on purpose: 7 or more digits in a row, 4 digits and a dash, and a day of the year with no year. Too many of those are plain lot numbers.
import { fromDayOfYear, iso, MONTHS, resolveYearDigit, validYmd, WINDOW_YEARS } from "./dates.ts";

export interface FormatDate { iso: string; how: string }
export interface Format {
  id: string;
  shape: string; // plain words, for the page and the spec
  example: string;
  source: string; // who printed or published it
  url: string;
  yearDigit: boolean; // one digit for the year, so the same code comes back every ten years
  test: RegExp;
  read: (m: RegExpExecArray, today: string) => FormatDate[];
}

const fda = (recall: string) => `https://api.fda.gov/food/enforcement.json?search=recall_number:%22${recall}%22`;
const CANNERS = "https://www.foodreference.com/html/tcannedfoodshelflife.html"; // the Canned Food Alliance list, from about 2001
const FOOD_BANK = "https://www.secondharvestmidtn.org/wp-content/uploads/2026/05/Food-codes-labeling-overview.pdf";
const MON = MONTHS.join("|");
const yy = (s: string) => 2000 + +s;
const day = (year: number | null, doy: string, how: string): FormatDate[] => {
  const date = year === null ? null : fromDayOfYear(year, +doy);
  return date ? [{ iso: date, how }] : [];
};
const full = (year: number, month: number, d: number, how: string): FormatDate[] => (validYmd(year, month, d) ? [{ iso: iso(year, month, d), how }] : []);

/** A letter for the month. Northern Fish runs A to L. Vietti and Second Harvest skip the letter I, so from J on both months are listed. */
const letterMonths = (letter: string): number[] => {
  const n = letter.charCodeAt(0) - 64;
  return [...(n <= 12 ? [n] : []), ...(n >= 10 && n <= 13 ? [n - 1] : [])];
};

/** The newest year ending in this digit. */
const yearOf = (digit: string, today: string) => [...Array(10).keys()].map((i) => +today.slice(0, 4) - i).find((y) => y % 10 === +digit)!;
/** One digit for the year fits any lot number too easily, so a date read that way has to be from the last 3 years, the longest limit on the chart. */
const recent = (date: string, today: string) => date >= `${+today.slice(0, 4) - 3}${today.slice(4)}`;

export const FORMATS: Format[] = [
  {
    id: "five", yearDigit: false, shape: "5 digits for the year and the day of the year, with a plant, a line or the word lot around them", example: "B25127", source: "Peak Cocktails", url: fda("H-0203-2025"),
    test: /^((?:[A-Z0-9]{0,8}[A-Z][ .-]?|\d{1,3} )?)(\d{5})(?:[ -]?([A-Z][A-Z0-9]{0,3}))?$/,
    read: ([, before, s, after], today) => [
      ...day(yy(s.slice(0, 2)), s.slice(2), `year 20${s.slice(0, 2)}, day ${s.slice(2)} of the year`),
      ...day(yy(s.slice(3)), s.slice(0, 3), `day ${s.slice(0, 3)} of the year, year 20${s.slice(3)}`),
      // Cucina Fresca (F-2359-2012) puts the shift first: 11002A is shift 1, day 100, year 2.
      ...(!before && after && /^[1-3]/.test(s) ? day(resolveYearDigit(+s[4], +s.slice(1, 4), today), s.slice(1, 4), `shift ${s[0]}, day ${s.slice(1, 4)} of the year, year digit ${s[4]}`) : []).filter((d) => recent(d.iso, today)),
      // Stagg Chili (the canners' list) puts month, day and a year digit after a plant letter: S02050 is February 5, 2000.
      ...(/^[A-Z]$/.test(before) && !after ? full(yearOf(s[4], today), +s.slice(0, 2), +s.slice(2, 4), `month ${s.slice(0, 2)}, day ${s.slice(2, 4)}, year digit ${s[4]}`) : []).filter((d) => recent(d.iso, today)),
    ],
  },
  {
    id: "four", yearDigit: true, shape: "4 digits for the year and the day of the year, with a plant or line after them", example: "3269KT70", source: "Kellogg (Pringles)", url: fda("F-1476-2014"),
    test: /^(\d{4})-?([A-Z][A-Z0-9]{0,4})$/,
    read: ([, s], today) => [
      ...day(resolveYearDigit(+s[0], +s.slice(1), today), s.slice(1), `year digit ${s[0]}, day ${s.slice(1)} of the year`),
      // Harry & David (F-0145-2013, F-0561-2013) print the day first: DDDYM.
      ...day(resolveYearDigit(+s[3], +s.slice(0, 3), today), s.slice(0, 3), `day ${s.slice(0, 3)} of the year, year digit ${s[3]}`),
    ],
  },
  {
    id: "mills", yearDigit: true, shape: "a letter for the month, a year digit, a plant letter, then the day", example: "G8A08", source: "Pillsbury, Green Giant and Progresso", url: CANNERS,
    test: /^([A-M])(\d)[A-Z](\d{2})$/,
    read: ([, letter, y, d], today) => letterMonths(letter).flatMap((month) => full(yearOf(y, today), month, +d, `month ${letter}, year digit ${y}, day ${d}`)),
  },
  {
    id: "batch", yearDigit: false, shape: "6 digits as month, day, year, then a 3 digit batch", example: "070110101", source: "Second Harvest co-op cans", url: FOOD_BANK,
    test: /^(\d{2})(\d{2})(\d{2})\d{3}$/,
    read: ([, m, d, y]) => full(yy(y), +m, +d, "month, day, year, then a batch number"),
  },
  {
    id: "spaced", yearDigit: false, shape: "a line, the day of the year and the year, with spaces", example: "1 155 14", source: "Waymouth Farms", url: fda("F-2314-2015"),
    test: /^\d (\d{3}) (\d{2})$/,
    read: ([, d, y]) => day(yy(y), d, `day ${d} of the year, year 20${y}`),
  },
  {
    id: "letter", yearDigit: true, shape: "a letter, then 4 digits", example: "K5069C1", source: "Hawaiian Host", url: fda("F-0811-2025"),
    test: /^([A-Z])(\d{4})(?:[A-Z]\d?)?$/,
    read: ([, letter, s], today) => [
      ...day(resolveYearDigit(+s[0], +s.slice(1), today), s.slice(1), `plant ${letter}, year digit ${s[0]}, day ${s.slice(1)} of the year`),
      // Vietti cans (Second Harvest's guide) and Northern Fish (F-0831-2017) use the letter for the month: C2211 is March 22, 2011.
      ...letterMonths(letter).flatMap((month) => full(yy(s.slice(2)), month, +s.slice(0, 2), `month ${letter}, day ${s.slice(0, 2)}, year 20${s.slice(2)}`)),
    ],
  },
  {
    id: "six", yearDigit: false, shape: "6 digits as month, day, year or as year, month, day", example: "030122-50029", source: "Cascade International Foods", url: fda("F-0984-2023"),
    test: /^(\d{2})(\d{2})(\d{2})(-\d{1,5}|[ -]?[A-Z][A-Z0-9]{0,3})?$/,
    read: ([, a, b, c, after]) => {
      const mdy = full(yy(c), +a, +b, "6 digits as month, day, year");
      // CV East (F-0481-2017) prints the year first. With a letter behind it, 6 digits that only fit year first are too often a serial number.
      const ymd = full(yy(a), +b, +c, "6 digits as year, month, day");
      if (!mdy.length && (after || !ymd.length)) return [];
      return [...mdy, ...full(yy(c), +b, +a, "6 digits as day, month, year"), ...ymd];
    },
  },
  {
    id: "eight", yearDigit: false, shape: "8 digits as a date", example: "20231114", source: "Naturz Organics", url: fda("F-1124-2024"),
    test: /^(\d{2})(\d{2})(\d{2})(\d{2})(?:[ -]?[A-Z][A-Z0-9]{0,3})?$/,
    read: ([, a, b, c, d]) => [
      ...full(+(a + b), +c, +d, "8 digits as year, month, day"),
      ...full(+(c + d), +a, +b, "8 digits as month, day, year"),
      ...full(+(c + d), +b, +a, "8 digits as day, month, year"),
    ],
  },
  {
    id: "month", yearDigit: false, shape: "a month name run together with the day, the year and a plant or line", example: "420AUG071703", source: "J R Simplot", url: fda("F-3577-2017"),
    test: new RegExp(`^(?:[A-Z]{1,3}|\\d{3})?(${MON})(\\d{2})(\\d{2})(?:\\d{2}|[A-Z][A-Z0-9/]*)?$`),
    read: (m) => full(yy(m[3]), MONTHS.indexOf(m[1]) + 1, +m[2], "month name, day, year"),
  },
];

/** Every date a known maker format gives for this code, or null when no format fits. "old" holds readings 10 to 16 years back, kept apart. */
export function readFormat(body: string, today: string, lot = false): { format: Format; dates: FormatDate[]; old: FormatDate[] } | null {
  const ty = +today.slice(0, 4), year = (d: FormatDate) => +d.iso.slice(0, 4);
  for (const format of FORMATS) {
    const m = lot && format.id === "four" ? null : format.test.exec(body); // 4 digits after the word LOT are too often a plain count
    if (!m) continue;
    const all = format.read(m, today);
    const dates = all.filter((d) => year(d) > ty - WINDOW_YEARS && (d.iso <= today || (format.id === "month" && year(d) <= ty + 5)));
    if (format.yearDigit && !dates.some((d) => recent(d.iso, today))) continue;
    if (dates.length) return { format, dates, old: all.filter((d) => year(d) <= ty - WINDOW_YEARS && year(d) >= ty - 16) };
  }
  return null;
}
