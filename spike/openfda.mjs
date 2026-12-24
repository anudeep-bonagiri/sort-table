// Spike: one real openFDA food enforcement lookup by brand and product words. No key needed.
// Run: node spike/openfda.mjs [brand] [product words...]
const brand = process.argv[2] || "Smucker";
const words = process.argv.slice(3).length ? process.argv.slice(3) : ["peanut", "butter"];
const search =
  `product_description:(${words.map(encodeURIComponent).join("+AND+")})` +
  `+AND+recalling_firm:%22${encodeURIComponent(brand)}%22`;
const url = `https://api.fda.gov/food/enforcement.json?search=${search}&sort=report_date:desc&limit=3`;

const t0 = Date.now();
let res;
try {
  res = await fetch(url, { signal: AbortSignal.timeout(30000) });
} catch (e) {
  console.error(`openFDA could not be reached: ${e.message}`);
  process.exit(1);
}
const ms = Date.now() - t0;
const body = await res.json();
if (!res.ok || !body.results?.length) {
  console.error(`openFDA returned nothing usable (HTTP ${res.status}): ${body.error?.message || "no results"}`);
  process.exit(1);
}
const newest = await (await fetch("https://api.fda.gov/food/enforcement.json?sort=report_date:desc&limit=1")).json();
console.log(`query: brand "${brand}", product words "${words.join(" ")}", no API key`);
console.log(`answered in ${ms} ms, ${body.meta.results.total} matching recall reports`);
console.log(`feed last updated: ${body.meta.last_updated}, newest report date in feed: ${newest.results[0].report_date}`);
for (const r of body.results) {
  console.log(`- ${r.recall_number} | ${r.report_date} | ${r.status} | ${r.recalling_firm} | ${r.product_description.slice(0, 80)}`);
}
console.log("PASS: openFDA can be searched by brand and product words without a key.");
