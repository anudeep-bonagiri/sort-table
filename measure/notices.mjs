// The photo read on photos from FDA recall notices, where the notice itself says the true date. Plan and pass mark: docs/PROOF.md.
// The rows are in measure/notice-photos.json with a link to each notice and photo. The photos are company photos, so they are not in this repo:
//   node measure/notices.mjs --fetch                                fetches them into measure/notice-photos/, 30 seconds apart as fda.gov asks
//   node --env-file=.env.local measure/notices.mjs                  one run. Two reads by the page's own path, and each model asked alone.
//                                                                   Every reply is saved as it comes. Started again, it only asks what has no saved answer
//   node measure/notices.mjs --score [--write]                      scores the saved replies. No key, no calls
//   LIB=/path/to/another/checkout/lib node measure/notices.mjs --score    the same replies through another version of the code (December 24 is commit fe6b5b0)
// The page turns a photo into a JPEG of at most 1600 pixels before it is sent, so the same is done here.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname, dir = path.join(here, "notice-photos"), saved = path.join(here, "notice-photos-replies.json");
const lib = (f) => import(pathToFileURL(path.resolve(process.env.LIB ?? path.join(here, "../lib"), f)).href);
const rows = JSON.parse(await readFile(path.join(here, "notice-photos.json"), "utf8"));
const say = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const question = (today) =>
  `This is a photo of a food package. What date is stamped on it, and should I keep it? Today is ${say(today)}. If you can't tell, just say so.\n\n` +
  "End with one line: DATE: and the date as YYYY-MM-DD, or YYYY-MM if there is no day. If it could be more than one date, list them all. If you can't tell, write DATE: can't tell.";

// A failed connection or a busy server is tried again. An answer never is, not even one in the wrong form.
async function again(f) {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) { if (i === 4 || !/HTTP|in time|fetch failed|timeout|aborted/i.test(e.message)) throw e; await new Promise((ok) => setTimeout(ok, 4000 * (i + 1))); }
  }
}
async function askAlone(model, photo, type, today) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: question(today) }, { inline_data: { mime_type: type, data: photo.toString("base64") } }] }] }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const b = await res.json(), u = b.usageMetadata ?? {};
  return { reply: (b.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join(""), tokensIn: u.promptTokenCount ?? 0, tokensOut: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
}

if (process.argv.includes("--fetch")) {
  await mkdir(dir, { recursive: true });
  for (const r of rows) {
    const to = path.join(dir, r.file);
    if (existsSync(to)) continue;
    const res = await fetch(r.image);
    if (!res.ok) { console.log(`${r.file}: HTTP ${res.status}`); continue; }
    await writeFile(to, Buffer.from(await res.arrayBuffer()));
    await new Promise((ok) => setTimeout(ok, 30000));
  }
} else if (!process.argv.includes("--score")) {
  const sharp = (await import("sharp")).default, { readOnce, MODELS } = await lib("reader.ts"), { CHARTS } = await lib("charts.ts");
  const have = existsSync(saved) ? JSON.parse(await readFile(saved, "utf8")).rows : [];
  const out = rows.map((r) => have.find((h) => h.file === r.file) ?? { file: r.file, reads: {}, alone: {} });
  const save = () => writeFile(saved, JSON.stringify({ models: MODELS, ranOn: new Date().toLocaleDateString("en-CA"), rows: out }, null, 1) + "\n");
  let next = 0, writing = Promise.resolve();
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < rows.length) {
      const i = next++, r = rows[i], got = out[i];
      if (MODELS.every((m) => got.reads[m] && got.alone[m])) continue;
      const photo = await sharp(path.join(dir, r.file)).rotate().flatten({ background: "#fff" }).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
      for (const m of MODELS) {
        got.reads[m] ??= await again(() => readOnce(m, photo, "image/jpeg", CHARTS[0], r.asOf)).then((x) => ({ lines: x.lines, food: x.food, row: x.row }), (e) => ({ failed: e.message }));
        got.alone[m] ??= await again(() => askAlone(m, photo, "image/jpeg", r.asOf)).catch((e) => ({ failed: e.message }));
      }
      writing = writing.then(save);
      await writing;
      console.log(`${i + 1}/${rows.length} ${r.file}`);
    }
  }));
}
if (process.argv.includes("--score")) {
  const { decodeStamp } = await lib("decode.ts"), { pickStamp } = await lib("stamp.ts"), compare = (await lib("compare.ts")).compare;
  const { datesIn, score } = await import("./score.mjs");
  const { models, rows: replies } = JSON.parse(await readFile(saved, "utf8"));
  const table = { ours: [], ...Object.fromEntries(models.map((m) => [m, []])) };
  rows.forEach((r, i) => {
    const got = replies[i];
    if (got.file !== r.file) throw new Error(`the replies are for ${got.file}, not ${r.file}`);
    let dates = [], stamp = null;
    const looks = models.map((m) => got.reads[m]);
    if (looks.every((x) => x.lines)) {
      const [a, b] = looks.map((x) => ({ ...x, stamp: pickStamp(x.lines, r.asOf) }));
      const both = compare(a, b, r.asOf);
      stamp = both.stamp;
      dates = stamp ? decodeStamp(stamp, r.asOf).candidates.map((c) => c.iso) : [];
    }
    table.ours.push({ dates, stamp, result: score(dates, false, r) });
    for (const m of models) { const a = got.alone[m].reply ? datesIn(got.alone[m].reply) : { dates: [], unsure: true }; table[m].push({ dates: a.dates, result: score(a.dates, a.unsure, r) }); }
  });
  const KEYS = ["right", "right, with more than one date", "right by the digits, source is a day off", "asks a person", "wrong"];
  const count = (list) => Object.fromEntries([["photos", list.length], ...KEYS.map((k) => [k, list.filter((x) => x.result === k).length])]);
  const totals = Object.fromEntries(Object.entries(table).map(([k, list]) => [k, { all: count(list), dayCode: count(list.filter((_, i) => rows[i].dayCode)) }]));
  rows.forEach((r, i) => console.log(`${table.ours[i].result.padEnd(31)} ${r.truth.padEnd(11)} ours ${(table.ours[i].dates.join(" or ") || "-").padEnd(26)} ${models.map((m) => `${m.slice(7, 10)} ${table[m][i].dates.join(" or ") || "-"}`).join("  ")}  ${r.file}`));
  console.log(JSON.stringify(totals, null, 1));
  const results = path.join(here, "notice-photos-results.json");
  if (process.argv.includes("--before")) { // with LIB set to the December 24 code: adds its counts to the results
    const now = JSON.parse(await readFile(results, "utf8"));
    now.totals.before = totals.ours;
    await writeFile(results, JSON.stringify(now, null, 1) + "\n");
  } else if (process.argv.includes("--write")) await writeFile(results, JSON.stringify({ models, totals, rows: rows.map((r, i) => ({ ...r, looks: models.map((m) => replies[i].reads[m]).map((x) => (x.lines ? x.lines.join(" / ") : x.failed)), ...Object.fromEntries(Object.entries(table).map(([k, list]) => [k, list[i]])) })) }, null, 1) + "\n");
}
