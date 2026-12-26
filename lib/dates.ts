// Calendar sums with no time and no time zone. Used by the decoder and by the maker formats.
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
export const WINDOW_YEARS = 10;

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
