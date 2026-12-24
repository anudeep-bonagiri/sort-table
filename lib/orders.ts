// Other ways makers have been known to order the digits of a bare code. The decoder reads 4 digits as a day of the year.
// These come from measure/codes.json. They cannot be told apart from the digits, only by the brand on the pack.
import { fromDayOfYear, iso, sayDate, validYmd } from "./decode.ts";

interface Order { brand: string; digits: 4 | 5; words: string; source: string; read: (s: string) => (y: number) => string | null; year: (s: string) => number }
const ymd = (y: number, m: number, d: number) => (validYmd(y, m, d) ? iso(y, m, d) : null);

const ORDERS: Order[] = [
  { brand: "Bush's", digits: 4, words: "month, day, year", source: "a list from about 2001, so it may be out of date", year: (s) => +s[3], read: (s) => (y) => ymd(y, +s[0], +s.slice(1, 3)) },
  { brand: "Napoleon", digits: 4, words: "year, month, day", source: "a 2012 FDA recall notice", year: (s) => +s[0], read: (s) => (y) => ymd(y, +s[1], +s.slice(2)) },
  { brand: "Yerba Prima", digits: 5, words: "day of the year, year, batch", source: "a 2025 FDA recall notice", year: (s) => +s[3], read: (s) => (y) => fromDayOfYear(y, +s.slice(0, 3)) },
  { brand: "Twin City Foods", digits: 5, words: "plant, day of the year, year", source: "a 2015 FDA recall notice", year: (s) => +s[4], read: (s) => (y) => fromDayOfYear(y, +s.slice(1, 4)) },
  { brand: "Deli Star", digits: 5, words: "year, day of the year, line", source: "a 2018 FDA recall notice", year: (s) => +s[0], read: (s) => (y) => fromDayOfYear(y, +s.slice(1, 4)) },
];

export interface OtherDate { brand: string; iso: string; note: string }

/** The newest past date each other order gives for these digits. */
export function otherDates(digits: string, today: string): OtherDate[] {
  const ty = +today.slice(0, 4);
  return ORDERS.filter((o) => o.digits === digits.length).flatMap((o) => {
    for (let y = ty; y > ty - 10; y--) {
      if (y % 10 !== o.year(digits)) continue;
      const date = o.read(digits)(y);
      if (date && date <= today) return [{ brand: o.brand, iso: date, note: `${o.brand} has printed ${o.words}. That would make it ${sayDate(date)}. The source is ${o.source}.` }];
    }
    return [];
  });
}
