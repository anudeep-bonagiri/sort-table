// Two looks at one photo, compared by plain code. The page uses this too, to replay a recorded run.
import { decodeStamp, type Decoded } from "./decode.ts";
import { UNREADABLE } from "./stamp.ts";

export interface Read {
  lines: string[]; // what the model copied, line by line
  stamp: string; // the line code picked from them, or UNREADABLE
  food: string;
  row: string | null; // a chart line id, or null when the photo does not show the food
}
export interface DoubleRead {
  reads: [Read, Read];
  agreed: boolean;
  stamp: string | null;
  food: string | null;
  row: string | null; // set only when both looks picked the same chart line
}

// Case, spacing, colons and commas do not count. Every other character does.
export const norm = (s: string) => s.toUpperCase().replace(/[:,]/g, " ").replace(/\s+/g, " ").trim();

// A date with no words is handled like a best by date, so one look that missed the words "best by" still says the same thing.
const kind = (d: Decoded) => (d.kind === "unlabelled" ? "best_by" : d.kind);

/** Two looks agree when they give the same text, or two texts that decode to the same kind of date and the same dates. */
export function compare(a: Read, b: Read, today: string): DoubleRead {
  const [sa, sb] = [norm(a.stamp), norm(b.stamp)];
  const real = sa !== "" && sb !== "" && sa !== UNREADABLE && sb !== UNREADABLE;
  const [da, db] = [decodeStamp(a.stamp, today), decodeStamp(b.stamp, today)];
  const sameDates = da.candidates.length > 0 && kind(da) === kind(db) && da.candidates.map((c) => c.iso).join() === db.candidates.map((c) => c.iso).join();
  const agreed = real && (sa === sb || sameDates);
  return {
    reads: [a, b],
    agreed,
    stamp: agreed ? (da.kind === "unlabelled" ? b : a).stamp.trim() : null, // the look that has the words, if one does
    food: agreed ? a.food.trim() || b.food.trim() || null : null,
    row: agreed && a.row === b.row ? a.row : null,
  };
}
