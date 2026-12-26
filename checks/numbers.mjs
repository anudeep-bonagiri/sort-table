// numbers: the counts the page and the write-up claim, recounted from the recorded results. No Gemini call.
// Decoder: every code in measure/codes.json is decoded again. Photos: the totals are recounted from the rows in measure/real-photos.json.
// Run: BASE_URL=http://localhost:PORT PLAYWRIGHT=/path/to/playwright node checks/numbers.mjs
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ROOT, base, fail, pass, browser } from "./_lib.mjs";

const read = async (f) => JSON.parse(await readFile(path.join(ROOT, "measure", f), "utf8"));
const { decodeStamp } = await import("../measure/decode-dec24.ts"); // the rules this result was made with
const [codes, rec, photos] = [await read("codes.json"), await read("results.json"), await read("real-photos.json")];

if (rec.rows.length !== codes.length) fail(`${codes.length} rows in results.json`, `${rec.rows.length}`);
codes.forEach((c, i) => {
  const now = decodeStamp(c.stamp, c.asOf).candidates.map((x) => x.iso).join();
  if (now !== rec.rows[i].dates.join()) fail(`results.json to match the decoder for ${c.maker} ${c.stamp}; run node measure/run.mjs --write`, `${rec.rows[i].dates} recorded, ${now} now`);
});
const n = (rows, k) => rows.filter((r) => r.result === k).length;
for (const k of ["right", "right, with more than one date", "to the lead", "wrong"]) {
  if (n(rec.rows, k) !== rec.totals.all[k]) fail(`${rec.totals.all[k]} codes "${k}"`, `${n(rec.rows, k)}`);
  if (n(photos.rows, k) !== photos.totals[k]) fail(`${photos.totals[k]} photos "${k}"`, `${n(photos.rows, k)}`);
}

const b = await browser();
const page = await b.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`${base()}/how-often-wrong`, { waitUntil: "networkidle", timeout: 30000 });
const shown = (await page.locator(".score b").allInnerTexts()).join(" ");
await b.close();
const a = rec.totals.all, p = photos.totals, t = rec.totals.asToday, more = "right, with more than one date";
if (t.KEEP.tooOld) fail("no code that is too old to come out as KEEP today", `${t.KEEP.tooOld}`);
const want = [a.right, a[more], a["right by the digits, source is a day off"], a["to the lead"], a.wrong, t.KEEP.codes, t["asks first"].codes, p.right, p[more], p["to the lead"], p.wrong].join(" ");
if (shown !== want) fail(`the page to show ${want}`, shown);
pass(`${a.codes} codes and ${p.pictures} photos recounted, the page shows ${want}`);
