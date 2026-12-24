// openFDA food enforcement lookup by brand and product words. No key needed.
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
}

const clean = (s: string) => s.replace(/[^A-Za-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

export function recallUrl(brand: string, product: string): string | null {
  const b = clean(brand);
  const words = clean(product).split(" ").filter((w) => w.length > 1);
  if (!b) return null;
  const q = encodeURIComponent(`"${b}"`);
  let search = `(recalling_firm:${q}+product_description:${q})`;
  if (words.length) search += `+AND+product_description:(${words.map(encodeURIComponent).join("+AND+")})`;
  return `https://api.fda.gov/food/enforcement.json?search=${search}&sort=report_date:desc&limit=3`;
}

const day = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

export async function findRecalls(brand: string, product: string): Promise<RecallResult> {
  const url = recallUrl(brand, product);
  if (!url) throw new Error("Type a brand name first.");
  const res = await fetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" });
  if (res.status === 404) {
    // openFDA answers 404 when nothing matches. Ask for the feed date on its own.
    const meta = await fetch("https://api.fda.gov/food/enforcement.json?limit=1", { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!meta.ok) throw new Error(`FDA data could not be read (HTTP ${meta.status}).`);
    return { feedDate: (await meta.json()).meta.last_updated, total: 0, hits: [] };
  }
  if (!res.ok) throw new Error(`FDA data could not be read (HTTP ${res.status}).`);
  const body = await res.json();
  return {
    feedDate: body.meta.last_updated,
    total: body.meta.results.total,
    hits: body.results.map((r: Record<string, string>) => ({
      recallNumber: r.recall_number,
      reportDate: day(r.report_date),
      status: r.status,
      firm: r.recalling_firm,
      product: r.product_description,
      reason: r.reason_for_recall,
    })),
  };
}
