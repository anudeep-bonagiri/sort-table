// How often is the date decoder wrong? Runs lib/decode.ts on published maker codes and compares with what the source says each code means.
// The codes are in measure/codes.json: FDA recall filings where the company explains its own code, and maker or extension pages.
// Test 1 reads each code as if it were the day its source was published, because a code from 2014 read today looks like one from 2024.
// Test 2 reads every code as if it were found today on canned corn, the longest limit on the chart, and counts what the page would answer.
// The split into "practice" and "held out" is a hash of the maker's name.
//   node measure/run.mjs practice          one line per practice code, for fixing the decoder
//   node measure/run.mjs --write           both halves, writes measure/results.json
//   DECODER=/path/to/old/decode.ts node measure/run.mjs    test 1 for another version of the decoder
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname;
const { decodeStamp } = await import(pathToFileURL(path.resolve(process.env.DECODER ?? path.join(here, "../lib/decode.ts"))).href);
const { decide } = await import("../lib/decide.ts");
const { addLimit } = await import("../lib/verdict.ts");
const { CHARTS } = await import("../lib/charts.ts");
const TODAY = "2026-12-24";
const corn = CHARTS[0].rows.find((r) => r.id === "can-low-acid");
const codes = JSON.parse(await readFile(path.join(here, "codes.json"), "utf8"));

// A source can give a full date, a month, a year, or a month and day with no year.
const same = (iso, truth) => (/^\d{4}/.test(truth) ? iso.startsWith(truth) : iso.endsWith(truth));

export function score(row) {
  const dates = decodeStamp(row.stamp, row.asOf).candidates.map((c) => c.iso);
  const hit = dates.some((d) => same(d, row.truth));
  const result =
    dates.length === 0 ? "to the lead"
    : hit && dates.length === 1 ? "right"
    : hit ? "right, with more than one date"
    : row.dayNumberIs && dates.includes(row.dayNumberIs) ? "right by the digits, source is a day off"
    : "wrong";
  // Test 2. A KEEP is wrong when the chart limit, counted from the real date, has already run out.
  const now = decide(decodeStamp(row.stamp, TODAY), corn, CHARTS[0], TODAY, { look: null, recall: { state: "not done" } });
  const real = row.truth.length === 10 ? row.truth : row.truth.length === 7 ? `${row.truth}-28` : `${row.truth}-12-31`;
  const stillGood = /^\d{4}/.test(row.truth) && addLimit(real, corn.limit.amount, corn.limit.unit) >= TODAY;
  return { ...row, dates, result, today: { answer: now.first === "look" ? "asks first" : now.call, tooOld: !stillGood } };
}

const RESULTS = ["right", "right by the digits, source is a day off", "right, with more than one date", "to the lead", "wrong"];
const count = (rows) => Object.fromEntries([["codes", rows.length], ["makers", new Set(rows.map((r) => r.maker)).size], ...RESULTS.map((k) => [k, rows.filter((r) => r.result === k).length])]);

const rows = codes.map(score);
const asToday = Object.fromEntries(["KEEP", "asks first", "CHECK", "TOSS", "ASK"].map((k) => [k, { codes: rows.filter((r) => r.today.answer === k).length, tooOld: rows.filter((r) => r.today.answer === k && r.today.tooOld).length }]));
const only = process.argv.find((a) => a === "practice");
if (only) {
  for (const r of rows.filter((r) => r.half === "practice")) console.log(`${r.result.padEnd(42)} ${r.stamp.padEnd(28)} means ${r.truth.padEnd(11)} read as ${r.dates.join(" or ") || "nothing"}   ${r.maker}`);
  console.log("practice", count(rows.filter((r) => r.half === "practice")));
} else {
  const totals = { practice: count(rows.filter((r) => r.half === "practice")), heldOut: count(rows.filter((r) => r.half === "held out")), all: count(rows), asToday };
  console.log(totals);
  if (process.argv.includes("--write")) {
    await writeFile(path.join(here, "results.json"), JSON.stringify({ totals, rows: rows.map(({ maker, stamp, truth, asOf, half, dates, result, today, source, url }) => ({ maker, stamp, truth, asOf, half, dates, result, today, source, url })) }, null, 1) + "\n");
    for (const r of rows.filter((r) => r.result === "wrong")) console.log(`WRONG ${r.half}: ${r.maker} ${r.stamp} means ${r.truth}, read as ${r.dates.join(" or ")}`);
  }
}
