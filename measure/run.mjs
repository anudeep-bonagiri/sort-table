// How often is the date decoder wrong? Runs lib/decode.ts on published maker codes and compares with what the source says each code means.
// The codes are in measure/codes.json: FDA recall filings where the company explains its own code, and maker or extension pages.
// Each code is decoded as of the day the source was published. The split into "practice" and "held out" is a hash of the maker's name.
//   node measure/run.mjs practice          one line per practice code, for fixing the decoder
//   node measure/run.mjs --write           both halves, writes measure/results.json
//   DECODER=/path/to/old/decode.ts node measure/run.mjs    totals for another version of the decoder
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname;
const { decodeStamp } = await import(pathToFileURL(path.resolve(process.env.DECODER ?? path.join(here, "../lib/decode.ts"))).href);
const codes = JSON.parse(await readFile(path.join(here, "codes.json"), "utf8"));

// A source can give a full date, a month, a year, or a month and day with no year.
const same = (iso, truth) => (/^\d{4}/.test(truth) ? iso.startsWith(truth) : iso.endsWith(truth));

export function score(row) {
  const dates = decodeStamp(row.stamp, row.asOf).candidates.map((c) => c.iso);
  const hit = dates.some((d) => same(d, row.truth));
  const result =
    dates.length === 0 ? "to the lead"
    : hit && dates.length === 1 ? "right"
    : hit ? "right, with another possible date"
    : row.dayNumberIs && dates.includes(row.dayNumberIs) ? "right by the digits, source is a day off"
    : "wrong";
  return { ...row, dates, result };
}

const RESULTS = ["right", "right by the digits, source is a day off", "right, with another possible date", "to the lead", "wrong"];
const count = (rows) => Object.fromEntries([["codes", rows.length], ["makers", new Set(rows.map((r) => r.maker)).size], ...RESULTS.map((k) => [k, rows.filter((r) => r.result === k).length])]);

const rows = codes.map(score);
const only = process.argv.find((a) => a === "practice");
if (only) {
  for (const r of rows.filter((r) => r.half === "practice")) console.log(`${r.result.padEnd(42)} ${r.stamp.padEnd(28)} means ${r.truth.padEnd(11)} read as ${r.dates.join(" or ") || "nothing"}   ${r.maker}`);
  console.log("practice", count(rows.filter((r) => r.half === "practice")));
} else {
  const totals = { practice: count(rows.filter((r) => r.half === "practice")), heldOut: count(rows.filter((r) => r.half === "held out")), all: count(rows) };
  console.log(totals);
  if (process.argv.includes("--write")) {
    await writeFile(path.join(here, "results.json"), JSON.stringify({ totals, rows: rows.map(({ maker, stamp, truth, half, dates, result, source, url }) => ({ maker, stamp, truth, half, dates, result, source, url })) }, null, 1) + "\n");
    for (const r of rows.filter((r) => r.result === "wrong")) console.log(`WRONG ${r.half}: ${r.maker} ${r.stamp} means ${r.truth}, read as ${r.dates.join(" or ")}`);
  }
}
