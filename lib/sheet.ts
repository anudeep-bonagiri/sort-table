// The printed sheet: for each chart line, the oldest best by date to keep. Spec: docs/DECODER_SPEC.md section 7.
// Plain code, same addLimit as the verdict, so paper and phone cannot disagree.
import { iso, parseIso } from "./decode.ts";
import { addLimit, type Chart, type ChartRow } from "./verdict.ts";

export const SHEET_DAYS = 7;

export function addDays(date: string, n: number): string {
  const { y, m, d } = parseIso(date);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** The oldest best by date that the chart line still allows on `day`. */
export function oldestKeep(row: ChartRow, day: string): string {
  const { amount, unit } = row.limit!;
  let date = day;
  while (addLimit(addDays(date, -1), amount, unit) >= day) date = addDays(date, -1);
  return date;
}

export interface SheetLine {
  row: ChartRow;
  oldest: string | null; // set only for limits of a month or more
  words: string; // what to do when there is no date to print
}

/** The last day the sheet may be used. */
export const sheetEnd = (today: string): string => addDays(today, SHEET_DAYS - 1);

/** Dates are worked out for the sheet's last day, so an earlier day is never too generous. */
export function sheetLines(chart: Chart, today: string): SheetLine[] {
  const end = sheetEnd(today);
  return chart.rows.map((row) => {
    if (row.rule === "discard_after_date") return { row, oldest: null, words: "Never past the date" };
    if (row.rule === "inspect") return { row, oldest: null, words: row.text };
    const { amount, unit } = row.limit!;
    if (row.frozenBy) return { row, oldest: null, words: `Frozen by its date: up to ${amount} ${unit}s past it. Not sure? Ask the lead` };
    if (unit === "day" || unit === "week") return { row, oldest: null, words: `Up to ${amount} ${unit}${amount === 1 ? "" : "s"} past the date` };
    return { row, oldest: oldestKeep(row, end), words: "" };
  });
}
