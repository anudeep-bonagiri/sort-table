// openFDA food enforcement lookup by brand. No key needed.
// A match is only ever a "possible match". No match never means the item is clear.

export interface RecallHit {
  recallNumber: string;
  reportDate: string; // YYYY-MM-DD
  status: string;
  firm: string;
  product: string;
  reason: string;
}
export interface RecallResult {
  feedDate: string; // when openFDA last updated the data
  total: number;
  hits: RecallHit[];
  open: string[]; // baby food and formula recalls still going on, one line per firm. Filled only when asked for
}

const OPEN_BABY = "https://api.fda.gov/food/enforcement.json?search=status:%22Ongoing%22+AND+product_description:(%22infant%22+%22baby+food%22+%22toddler%22)&sort=report_date:desc&limit=100";

/** A brand can be misspelled, so for baby food the open recalls are shown by name as well. */
async function openBabyRecalls(): Promise<string[]> {
  const res = await fetch(OPEN_BABY, { signal: AbortSignal.timeout(15000), cache: "no-store" });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`FDA data could not be read (HTTP ${res.status}).`);
  const byFirm = new Map<string, string>();
  for (const r of (await res.json()).results as Record<string, string>[]) {
    if (!byFirm.has(r.recalling_firm)) byFirm.set(r.recalling_firm, r.product_description.replace(/^\d+\.\s*/, "").replace(/\s+/g, " ").trim().slice(0, 60));
  }
  return [...byFirm].map(([firm, product]) => `${firm}: ${product}`);
}

const words = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

/** The ways a brand could be spelled in the FDA text: as typed, with no spaces, and with or without the apostrophe. */
export function brandSpellings(brand: string): string[] {
  const b = words(brand);
  if (!b) return [];
  return [...new Set([b, b.replaceAll(" ", ""), b.replaceAll("'", ""), b.replace(/'s$/, ""), b.replace(/'s$/, "").replaceAll(" ", ""), ...(/[^' ]{3}s$/.test(b) ? [b.slice(0, -1), `${b.slice(0, -1)}'s`] : [])])];
}

/** Only the brand is searched. Product words would hide a recall whenever they are not the FDA's words. */
export function recallUrl(brand: string): string | null {
  const parts = brandSpellings(brand).flatMap((b) => {
    const q = encodeURIComponent(`"${b}"`);
    const starts = b.length >= 6 && !/[ ']/.test(b) ? [`recalling_firm:${b}*`, `product_description:${b}*`] : [];
    return [`recalling_firm:${q}`, `product_description:${q}`, ...starts];
  });
  return parts.length ? `https://api.fda.gov/food/enforcement.json?search=(${parts.join("+")})&sort=report_date:desc&limit=50` : null;
}

/** A recall answer only counts for the exact brand, product and stamp it was asked about. Change one and the answer is gone. */
export const recallKey = (...parts: string[]) => JSON.stringify(parts.map((p) => p.trim()));

const day = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

export async function findRecalls(brand: string, product: string, baby = false): Promise<RecallResult> {
  const url = recallUrl(brand);
  if (!url) throw new Error("Type a brand name first.");
  const open = baby ? await openBabyRecalls() : [];
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" });
  if (res.status === 404) {
    // openFDA answers 404 when nothing matches. Ask for the feed date on its own.
    const meta = await fetch("https://api.fda.gov/food/enforcement.json?limit=1", { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!meta.ok) throw new Error(`FDA data could not be read (HTTP ${meta.status}).`);
    return { feedDate: (await meta.json()).meta.last_updated, total: 0, hits: [], open };
  }
  if (!res.ok) throw new Error(`FDA data could not be read (HTTP ${res.status}).`);
  const body = await res.json();
  const want = words(product).split(" ").filter((w) => w.length > 2);
  const about = (r: Record<string, string>) => want.filter((w) => r.product_description.toLowerCase().includes(w)).length;
  return {
    open,
    feedDate: body.meta.last_updated,
    total: body.meta.results.total,
    // Recalls still going on first, then the ones that mention the product words, newest first within each.
    hits: body.results.sort((a: Record<string, string>, b: Record<string, string>) => +(b.status === "Ongoing") - +(a.status === "Ongoing") || about(b) - about(a)).slice(0, 3).map((r: Record<string, string>) => ({
      recallNumber: r.recall_number,
      reportDate: day(r.report_date),
      status: r.status,
      firm: r.recalling_firm,
      product: r.product_description,
      reason: r.reason_for_recall,
    })),
  };
}
