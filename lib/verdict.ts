// Verdict: decoded dates plus one chart line give KEEP, CHECK, TOSS or ASK. Spec: docs/DECODER_SPEC.md section 5.
import { daysInMonth, iso, parseIso, sayDate, KIND_LABEL, type Decoded } from "./decode.ts";
import { otherDates } from "./orders.ts";

export type Unit = "day" | "week" | "month" | "year";
export interface ChartRow {
  id: string;
  section: string;
  label: string;
  rule: "limit" | "discard_after_date" | "inspect";
  limit?: { amount: number; unit: Unit };
  text: string;
  examples?: string;
  frozenBy?: string; // the guidelines' own condition: this food only counts if it was frozen on or before its date
  recallFirst?: boolean; // our own rule: no KEEP before the recall check is done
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
export interface Look {
  olderYear: number; // the same code fits a pack ten years older
  otherOrder: string | null; // the date the same digits give in another order, when that is over ten years old
  brands: string[]; // makers known to order these digits another way, where that would not be a KEEP
}
export interface Verdict {
  call: Call;
  why: string;
  date: string | null; // the date the verdict used (oldest meaning)
  keepThrough: string | null; // last day the chart line allows, when it has a limit
  pastPrintedKept: boolean; // counts toward the tally
  rule: "chart" | "ours"; // "ours" is a rule this tool adds, which the chart does not say
  look: Look | null; // set on a KEEP from a bare code, which only stands if someone looks at the pack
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

const SHELF = "Shelf stable";
// Our own rule: how far ahead a date can be before it looks like a misread. Shelf food 5 years, frozen 3, the rest 1.
const yearsAhead = (row: ChartRow) => (row.section === SHELF ? 5 : row.section === "Frozen" ? 3 : 1);

type One = Omit<Verdict, "look">;
function judgeOne(date: string, d: Decoded, row: ChartRow, today: string): One {
  const kind = d.kind!;
  const base = { date, keepThrough: null as string | null, pastPrintedKept: false, rule: "chart" as Verdict["rule"] };
  const what = KIND_LABEL[kind];
  if (row.rule === "inspect") {
    return { ...base, call: "CHECK", why: `The chart gives no time limit for this food. It says: ${row.text}.` };
  }
  const through = row.limit ? addLimit(date, row.limit.amount, row.limit.unit) : null;
  if (kind === "pack") {
    if (!through) return { ...base, call: "ASK", why: `The chart says "${row.text}" for this food, and the stamp is a pack date, not a date to use it by.` };
    if (row.frozenBy) return { ...base, call: "ASK", why: `${row.frozenBy}. The stamp is a pack date, so it does not say when that was.` };
    return today <= through
      ? { ...base, keepThrough: through, call: "KEEP", why: `Packed ${sayDate(date)}. The chart limit runs to ${sayDate(through)}.` }
      : { ...base, keepThrough: through, call: "CHECK", rule: "ours", why: `Packed ${sayDate(date)}. The chart limit ran out on ${sayDate(through)}, counted from the pack date. Look for a printed best by date, or ask the lead.` };
  }
  if (today <= date) {
    if (date > addLimit(today, yearsAhead(row), "year")) return { ...base, call: "ASK", rule: "ours", why: `The ${what}, ${sayDate(date)}, is too far ahead for this food. The stamp may be misread.` };
    return { ...base, call: "KEEP", why: `The ${what}, ${sayDate(date)}, has not passed.` };
  }
  if (!through) return { ...base, call: "TOSS", why: `The ${what}, ${sayDate(date)}, has passed and the chart says "${row.text}" for this food.` };
  if (today > through) return { ...base, keepThrough: through, call: "TOSS", why: `Past its ${what}, ${sayDate(date)}, and past the chart limit, ${sayDate(through)}.` };
  // From here the date has passed and the chart limit has not.
  if (row.frozenBy) return { ...base, keepThrough: through, call: "ASK", why: `Past its ${what}, ${sayDate(date)}. The chart allows ${row.text.replace(" after code date", "")} more, but only for meat frozen on or before that date, and the stamp cannot show that.` };
  if (kind === "use_by" && row.section !== SHELF) return { ...base, keepThrough: through, call: "ASK", rule: "ours", why: `Past its ${what}, ${sayDate(date)}. The guidelines call use by a quality date only for shelf food, so this one goes to the lead.` };
  if (d.kindWords === "DO NOT USE AFTER") return { ...base, keepThrough: through, call: "ASK", rule: "ours", why: `The maker says do not use it after ${sayDate(date)}, and that has passed.` };
  return { ...base, keepThrough: through, pastPrintedKept: true, call: "KEEP", why: `Past its ${what}, ${sayDate(date)}, but the chart allows it through ${sayDate(through)}.` };
}

const ask = (why: string, rule: Verdict["rule"] = "ours"): Verdict => ({ call: "ASK", why, date: null, keepThrough: null, pastPrintedKept: false, rule, look: null });

/** What the stamp and the chart say. Use decide() for anything a person acts on: it adds the recall check and the look at the pack. */
export function judge(decoded: Decoded, row: ChartRow, today: string): Verdict {
  if (decoded.digits && !decoded.code) return ask("These digits have no words and no slashes, so they may be a lot number and not a date.");
  if (!decoded.candidates.length || decoded.kind === null) return ask("The decoder does not know this stamp format.");
  const all = decoded.candidates.map((c) => judgeOne(c.iso, decoded, row, today));
  const calls = new Set(all.map((v) => v.call));
  if (calls.size > 1) return ask(`The stamp could mean ${all.length} dates and they give different answers (${[...calls].join(", ")}).`);
  const oldest = all[0]; // candidates are sorted oldest first
  const v: Verdict = { ...oldest, look: null };
  if (all.length > 1) v.why = `${oldest.why} The stamp could mean ${all.length} dates. Every one gives the same answer, so the oldest is shown.`;
  if (v.call === "KEEP" && decoded.code) {
    const others = decoded.digits ? otherDates(decoded.digits, today) : [];
    v.look = { olderYear: parseIso(oldest.date!).y - 10, otherOrder: null, brands: others.filter((o) => judgeOne(o.iso, decoded, row, today).call !== "KEEP").map((o) => o.brand) };
  }
  if (v.call === "KEEP" && decoded.old.length) v.look = { olderYear: parseIso(decoded.old[0].iso).y, otherOrder: decoded.old[0].iso, brands: [] };
  return v;
}
