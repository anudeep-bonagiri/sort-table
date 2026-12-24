// Reads every picture in a folder with the app's own reader and compares with the true text in truth.json.
// truth.json gives "stamp", or "lines" and "asOf" for a photo with several printed lines taken on an earlier day.
// Needs GEMINI_API_KEY. Run: node --env-file=.env.local measure/photos.mjs measure/made-up-fresh [--write]
//   ONE_MODEL=1 uses the first model for both looks, to show why the app uses two.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

if (process.env.ONE_MODEL) process.env.GEMINI_MODEL_2 = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const { MODELS, readTwice } = await import("../lib/reader.ts");
const { CHARTS } = await import("../lib/charts.ts");
const { decodeStamp } = await import("../lib/decode.ts");
const { pickStamp } = await import("../lib/stamp.ts");

const dir = path.resolve(process.argv[2]);
const truth = JSON.parse(await readFile(path.join(dir, "truth.json"), "utf8"));
const files = Object.keys(truth);
const bare = (s) => s.toUpperCase().replace(/[^0-9A-Z]/g, "");
// What the app ends up showing: the kind of date and every date the stamp could mean, or nothing, which goes to the lead.
const shown = (s, today) => { const d = decodeStamp(s ?? "", today); return d.candidates.length ? `${d.kind} ${d.candidates.map((c) => c.iso)}` : null; };

const rows = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < files.length) {
    const file = files[next++], want = truth[file], t = Date.now(), today = want.asOf ?? "2026-12-24";
    const lines = want.lines ?? [want.stamp], best = shown(pickStamp(lines, today), today); // what a perfect copy would show
    let looks, result, copied = [];
    try {
      const r = await readTwice(await readFile(path.join(dir, file)), "image/jpeg", CHARTS[0], today);
      looks = r.reads.map((x) => x.lines.join(" / "));
      copied = r.reads.map((x) => (want.dates ?? [want.stamp]).every((d) => bare(x.lines.join(" ")).includes(bare(d)))); // did this look copy every printed date
      const got = r.agreed ? shown(r.stamp, today) : null;
      result = got === null ? "to the lead" : got === best ? "right" : "wrong";
    } catch (e) {
      looks = [e.message]; result = "no answer";
    }
    rows.push({ file, printed: lines.join(" / "), how: want.how, looks, copied, result, perfectCopyGoesToLead: best === null, ...(want.page ? { page: want.page, license: want.license } : {}), ms: Date.now() - t });
  }
}));
rows.sort((a, b) => a.file.localeCompare(b.file));
for (const r of rows) console.log(`${r.result.padEnd(12)} ${r.file.padEnd(28)} printed ${JSON.stringify(r.printed).padEnd(28)} looks ${r.looks.map((l) => JSON.stringify(l)).join(" and ")}`);
const n = (k) => rows.filter((r) => r.result === k).length;
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const totals = { pictures: rows.length, right: n("right"), "to the lead": n("to the lead"), wrong: n("wrong"), "no answer": n("no answer"), "first look copied the date": rows.filter((r) => r.copied[0]).length, "second look copied the date": rows.filter((r) => r.copied[1]).length, "a perfect copy would also go to the lead": rows.filter((r) => r.perfectCopyGoesToLead).length, "middle wait in ms": ms[ms.length >> 1] };
console.log(MODELS.join(" and "), totals);
if (process.argv.includes("--write")) await writeFile(`${dir}${process.env.ONE_MODEL ? "-one-model" : ""}.json`, JSON.stringify({ models: MODELS, totals, rows: rows.map(({ ms: _, ...r }) => r) }, null, 1) + "\n");
