// Verdict: decoded dates plus one chart line give KEEP, CHECK, TOSS or ASK. Spec: docs/DECODER_SPEC.md section 5.
import { daysInMonth, iso, parseIso, sayDate, KIND_LABEL, type Decoded } from "./decode.ts";

export type Unit = "day" | "week" | "month" | "year";
export interface ChartRow {
  id: string;
  section: string;
  label: string;
  rule: "limit" | "discard_after_date" | "inspect";
  limit?: { amount: number; unit: Unit };
  text: string;
  examples?: string;
}
export interface Chart {
  id: string;
  name: string;
  publisher: string;
  title: string;
  url: string;
  fetched: string;
  basis: string;
  note?: string;
  rows: ChartRow[];
}

export type Call = "KEEP" | "CHECK" | "TOSS" | "ASK";
export interface Verdict {
  call: Call;
  why: string;
  date: string | null; // the date the verdict used (oldest meaning)
  keepThrough: string | null; // last day the chart line allows, when it has a limit
  pastPrintedKept: boolean; // counts toward the tally
}

export function addLimit(date: string, amount: number, unit: Unit): string {
  const { y, m, d } = parseIso(date);
  if (unit === "day" || unit === "week") {
    const t = new Date(Date.UTC(y, m - 1, d + amount * (unit === "week" ? 7 : 1)));
    return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  }
  const months = (y * 12 + (m - 1)) + (unit === "year" ? amount * 12 : amount);
  const ny = Math.floor(months / 12);
  const nm = (months % 12) + 1;
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

function judgeOne(date: string, kind: NonNullable<Decoded["kind"]>, row: ChartRow, today: string): Verdict {
  const base = { date, keepThrough: null as string | null, pastPrintedKept: false };
  const what = KIND_LABEL[kind];
  if (row.rule === "inspect") {
    return { ...base, call: "CHECK", why: `The chart gives no time limit for this food. It says: ${row.text}.` };
  }
  if (kind === "use_by") {
    return today <= date
      ? { ...base, call: "KEEP", why: `The use by date, ${sayDate(date)}, has not passed.` }
      : { ...base, call: "TOSS", why: `The use by date, ${sayDate(date)}, has passed. Use by dates are never extended.` };
  }
  if (kind === "pack") {
    if (row.rule === "discard_after_date") {
      return { ...base, call: "ASK", why: `The chart says "${row.text}" for this food, and the stamp is a pack date, not a date to use it by.` };
    }
    const through = addLimit(date, row.limit!.amount, row.limit!.unit);
    return today <= through
      ? { ...base, keepThrough: through, call: "KEEP", why: `Packed ${sayDate(date)}. Counting the chart limit from the pack date gives ${sayDate(through)}, which has not passed.` }
      : { ...base, keepThrough: through, call: "CHECK", why: `Packed ${sayDate(date)}. Counting the chart limit from the pack date gives ${sayDate(through)}, which has passed. The chart counts from the printed best by date, so look for one on the item or ask the lead.` };
  }
  if (today <= date) {
    return { ...base, call: "KEEP", why: `The ${what}, ${sayDate(date)}, has not passed.` };
  }
  if (row.rule === "discard_after_date") {
    return { ...base, call: "TOSS", why: `The ${what}, ${sayDate(date)}, has passed and the chart says "${row.text}" for this food.` };
  }
  const through = addLimit(date, row.limit!.amount, row.limit!.unit);
  return today <= through
    ? { ...base, keepThrough: through, pastPrintedKept: true, call: "KEEP", why: `Past its ${what}, ${sayDate(date)}, but the chart allows it through ${sayDate(through)}.` }
    : { ...base, keepThrough: through, call: "TOSS", why: `Past its ${what}, ${sayDate(date)}, and past the chart limit, ${sayDate(through)}.` };
}

export function judge(decoded: Decoded, row: ChartRow, today: string): Verdict {
  if (!decoded.candidates.length || decoded.kind === null) {
    return { call: "ASK", why: "The decoder does not know this stamp format. It does not guess.", date: null, keepThrough: null, pastPrintedKept: false };
  }
  const all = decoded.candidates.map((c) => judgeOne(c.iso, decoded.kind!, row, today));
  const calls = new Set(all.map((v) => v.call));
  if (calls.size > 1) {
    return {
      call: "ASK",
      why: `The stamp could mean ${all.length} dates and they give different answers (${[...calls].join(", ")}).`,
      date: null,
      keepThrough: null,
      pastPrintedKept: false,
    };
  }
  const oldest = all[0]; // candidates are sorted oldest first
  return all.length > 1 ? { ...oldest, why: `${oldest.why} The stamp could mean ${all.length} dates. Every one gives the same answer, so the oldest is shown.` } : oldest;
}
