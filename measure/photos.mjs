// Reads every picture in a folder with the app's own reader and compares with the true text in truth.json.
// truth.json maps a file name to the printed stamp ("can1.jpg": "4193"), or to an object with "stamp",
// or "lines" and "asOf" for a photo with several printed lines taken on an earlier day.
// Needs GEMINI_API_KEY. Run: node --env-file=.env.local measure/photos.mjs measure/made-up-fresh [--write]
//   ONE_MODEL=1 uses the first model for both looks, to show why the app uses two.
//   --recount scores the replies already saved in <folder>.json again with today's code. No key, no calls, no photos needed.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

if (process.env.ONE_MODEL) process.env.GEMINI_MODEL_2 = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const { MODELS, compare, readTwice } = await import("../lib/reader.ts");
const { CHARTS } = await import("../lib/charts.ts");
const { decodeStamp } = await import("../lib/decode.ts");
const { pickStamp } = await import("../lib/stamp.ts");

const dir = path.resolve(process.argv[2]);
const file = `${dir}${process.env.ONE_MODEL ? "-one-model" : ""}.json`;
const TYPE = { png: "image/png", webp: "image/webp", heic: "image/heic" };
const bare = (s) => s.toUpperCase().replace(/[^0-9A-Z]/g, "");
// What the app ends up showing: the kind of date and every date the stamp could mean, or nothing, which goes to the lead.
const shown = (s, today) => { const d = decodeStamp(s ?? "", today); return d.candidates.length ? `${d.kind} ${d.candidates.map((c) => c.iso)}` : null; };

// Two sets of copied lines, scored by the app's own code against what is printed.
function score(looks, printed, today) {
  const best = shown(pickStamp(printed, today), today); // what a perfect copy would show
  const read = (lines) => ({ lines, stamp: pickStamp(lines, today), food: "", row: null });
  const r = compare(read(looks[0]), read(looks[1]), today);
  const got = r.agreed ? shown(r.stamp, today) : null;
  const datesOnScreen = got ? got.split(" ")[1].split(",") : [];
  const result = got === null ? "to the lead" : got !== best ? "wrong" : datesOnScreen.length > 1 ? "right, with more than one date" : "right";
  return { result, perfectCopyGoesToLead: best === null, datesOnScreen };
}

let rows = [], models = MODELS;
if (process.argv.includes("--recount")) {
  const saved = JSON.parse(await readFile(file, "utf8"));
  models = saved.models;
  rows = saved.rows.map((r) => ({ ...r, copied: r.copied ?? r.looks.map((l) => bare(l).includes(bare(r.printed))), asOf: r.asOf ?? "2026-12-24", ...(r.result === "no answer" ? { datesOnScreen: [] } : score(r.looks.map((l) => (l ? l.split(" / ") : [])), r.printed.split(" / "), r.asOf ?? "2026-12-24")) }));
} else {
  const truth = Object.fromEntries(Object.entries(JSON.parse(await readFile(path.join(dir, "truth.json"), "utf8"))).map(([f, t]) => [f, typeof t === "string" ? { stamp: t } : t]));
  const files = Object.keys(truth);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < files.length) {
      const name = files[next++], want = truth[name], asOf = want.asOf ?? new Date().toLocaleDateString("en-CA"), printed = want.lines ?? [want.stamp];
      const row = { file: name, printed: printed.join(" / "), how: want.how, looks: [], copied: [], asOf, ...(want.page ? { page: want.page, license: want.license } : {}) };
      try {
        const r = await readTwice(await readFile(path.join(dir, name)), TYPE[name.split(".").pop().toLowerCase()] ?? "image/jpeg", CHARTS[0], asOf);
        const lines = r.reads.map((x) => x.lines);
        rows.push({ ...row, looks: lines.map((l) => l.join(" / ")), copied: lines.map((l) => (want.dates ?? [want.stamp]).every((d) => bare(l.join(" ")).includes(bare(d)))), food: r.reads.map((x) => x.row), ...score(lines, printed, asOf) });
      } catch (e) {
        rows.push({ ...row, looks: [e.message, e.message], copied: [false, false], result: "no answer", perfectCopyGoesToLead: false, datesOnScreen: [] });
      }
    }
  }));
  rows.sort((a, b) => a.file.localeCompare(b.file));
}
for (const r of rows) console.log(`${r.result.padEnd(31)} ${r.file.padEnd(28)} printed ${JSON.stringify(r.printed).padEnd(28)} looks ${r.looks.map((l) => JSON.stringify(l)).join(" and ")}${r.datesOnScreen.length ? `  shows ${r.datesOnScreen.join(" or ")}` : ""}`);
const n = (k) => rows.filter((r) => r.result === k).length;
const totals = {
  pictures: rows.length, right: n("right"), "right, with more than one date": n("right, with more than one date"), "to the lead": n("to the lead"), wrong: n("wrong"), "no answer": n("no answer"),
  "first look copied the date": rows.filter((r) => r.copied[0]).length, "second look copied the date": rows.filter((r) => r.copied[1]).length, "a perfect copy would also go to the lead": rows.filter((r) => r.perfectCopyGoesToLead).length,
};
console.log(models.join(" and "), totals);
if (process.argv.includes("--write")) await writeFile(file, JSON.stringify({ models, totals, rows }, null, 1) + "\n");
