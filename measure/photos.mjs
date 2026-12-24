// Reads every picture in a folder with the app's own reader and compares with the true text in truth.json.
// Needs GEMINI_API_KEY. Run: node --env-file=.env.local measure/photos.mjs measure/made-up-fresh [--write]
//   ONE_MODEL=1 uses the first model for both looks, to show why the app uses two.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

if (process.env.ONE_MODEL) process.env.GEMINI_MODEL_2 = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const { MODELS, readTwice } = await import("../lib/reader.ts");
const { CHARTS } = await import("../lib/charts.ts");
const { decodeStamp } = await import("../lib/decode.ts");

const dir = path.resolve(process.argv[2]);
const truth = JSON.parse(await readFile(path.join(dir, "truth.json"), "utf8"));
const files = Object.keys(truth);
const today = "2026-12-24";
// What the app ends up showing: the kind of date and every date the stamp could mean, or nothing, which goes to the lead.
const shown = (s) => { const d = decodeStamp(s ?? "", today); return d.candidates.length ? `${d.kind} ${d.candidates.map((c) => c.iso)}` : null; };

const rows = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < files.length) {
    const file = files[next++], want = truth[file], t = Date.now();
    let looks, result;
    try {
      const r = await readTwice(await readFile(path.join(dir, file)), "image/jpeg", CHARTS[0], today);
      looks = r.reads.map((x) => x.lines.join(" / "));
      const got = r.agreed ? shown(r.stamp) : null;
      result = got === null ? "to the lead" : got === shown(want.stamp) ? "right" : "wrong";
    } catch (e) {
      looks = [e.message]; result = "no answer";
    }
    rows.push({ file, printed: want.stamp, how: want.how, looks, result, ms: Date.now() - t });
  }
}));
rows.sort((a, b) => a.file.localeCompare(b.file));
for (const r of rows) console.log(`${r.result.padEnd(12)} ${r.file.padEnd(28)} printed ${JSON.stringify(r.printed).padEnd(28)} looks ${r.looks.map((l) => JSON.stringify(l)).join(" and ")}`);
const n = (k) => rows.filter((r) => r.result === k).length;
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const totals = { pictures: rows.length, right: n("right"), "to the lead": n("to the lead"), wrong: n("wrong"), "no answer": n("no answer"), "middle wait in ms": ms[ms.length >> 1] };
console.log(MODELS.join(" and "), totals);
if (process.argv.includes("--write")) await writeFile(`${dir}${process.env.ONE_MODEL ? "-one-model" : ""}.json`, JSON.stringify({ models: MODELS, totals, rows: rows.map(({ ms: _, ...r }) => r) }, null, 1) + "\n");
