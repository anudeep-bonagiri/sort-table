// The answer a person acts on. judge() reads the stamp and the chart. This adds what the stamp cannot show.
// One rule for all of it: any doubt becomes ASK. A KEEP that should not be one is the worst thing this can do.
import { sayDate, type Decoded } from "./decode.ts";
import { judge, type Call, type Chart, type ChartRow, type Verdict } from "./verdict.ts";

export type Recall =
  | { state: "not done" }
  | { state: "failed" }
  | { state: "none"; feedDate: string; open: string[] } // open: other baby food recalls still going on, asked for only for baby food
  | { state: "match"; total: number; firm: string; reported: string; status: string; reason: string };

export interface Facts {
  look: "no" | "yes" | null; // "is it rusty, faded, old, or one of these brands?" null until someone answers
  recall: Recall;
}

export interface Decision extends Omit<Verdict, "call"> {
  call: Call | null; // null while something has to be done first
  first: "look" | "recall" | null; // what has to be done first
  question: string; // the one plain question, when first is "look"
  older: string; // why the question is asked: the same code on an older pack
  caveat: string; // goes right under a KEEP
  recallNote: string; // goes next to every verdict
}

const orList = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} or ${a[a.length - 1]}`);

export function decide(decoded: Decoded, row: ChartRow, chart: Chart, today: string, facts: Facts): Decision {
  const v = judge(decoded, row, today);
  const { recall } = facts;
  const noun = row.id.startsWith("can") ? "can" : "pack";
  const recallNote =
    recall.state === "none" ? `No match in FDA recall data of ${sayDate(recall.feedDate)}. That does not clear the item, and meat and poultry recalls are kept by the USDA, not here.`
    : recall.state === "failed" ? "The recall check failed, so recalls are not checked."
    : recall.state === "match" ? "" : "Recalls not checked yet.";
  const out: Decision = { ...v, first: null, question: "", older: "", caveat: "", recallNote };
  const ask = (why: string): Decision => ({ ...out, call: "ASK", first: null, why, rule: "ours", pastPrintedKept: false, caveat: "", question: "" });

  if (recall.state === "match") {
    return ask(`Possible recall. FDA data lists ${recall.total} for this brand. One is from ${recall.firm}, reported ${sayDate(recall.reported)}, status ${recall.status.toLowerCase()}: ${recall.reason}`);
  }
  if (today < chart.fetched) return ask(`This phone says today is ${sayDate(today)}, which is before this chart was copied. Set the phone's date first.`);
  if (v.call !== "KEEP") return out;

  if (row.frozenBy) out.caveat = "Only if it is frozen now, and was frozen on or before that date.";
  if (v.look) {
    const { olderYear, otherOrder, brands } = v.look;
    const other = brands.length ? `, or made by ${orList(brands)}` : "";
    out.older = decoded.format && !decoded.format.yearDigit && !otherOrder ? "Digits like these can also be a plain lot number, with no date in it."
      : otherOrder ? `In another order these digits are ${sayDate(otherOrder)}.` : decoded.digits?.length === 4 || decoded.format ? `A ${olderYear} ${noun} has the same code.` : `From some makers this code means ${olderYear}.`;
    out.caveat = `${out.older} Rusty, faded${brands.length ? ` or ${orList(brands)}` : " or old"}? Ask the lead.`;
    out.question = `Is it rusty, faded or clearly old${other}?`;
    if (facts.look === null) return { ...out, call: null, first: "look" };
    if (facts.look === "yes") return ask(`${out.older}${brands.length ? ` ${orList(brands)} has also ordered the digits another way.` : ""} The stamp cannot settle it.`);
  }
  if (row.recallFirst) {
    if (recall.state === "not done") return { ...out, call: null, first: "recall" };
    if (recall.state === "failed") return ask("The recall check failed. Baby food and formula are not kept without one.");
    if (recall.open.length) {
      out.question = "Is it one of these? Their recalls are still open.";
      if (facts.look === null) return { ...out, call: null, first: "look" };
      if (facts.look === "yes") return ask("It may be one of the baby foods with an open recall.");
    }
  }
  return out;
}
