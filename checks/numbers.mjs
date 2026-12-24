// numbers: the read counts the entry claims, recounted from the recorded reads and compared with the /proof page.
// proof/results.json: { "model": "...", "ran_at": "...", "rows": [{ "file", "sha256", "truth", "read1", "read2" }] }
// written by one command anyone can rerun (npm run proof) over proof/photos/, photos that were not used to tune the prompt.
// The simpler thing it is measured against is one read with no second read.
// /proof shows the counts in elements marked data-proof = photos, right, lead, wrong, single-wrong.
// Run: BASE_URL=http://localhost:PORT PLAYWRIGHT=/path/to/playwright node checks/numbers.mjs   (2 Gemini reads)
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { ROOT, base, fail, pass, browser, norm, bucket, readPhoto, shapeProblem } from "./_lib.mjs";

const file = path.join(ROOT, "proof", "results.json");
if (!existsSync(file)) fail("proof/results.json, the recorded reads of the held-out photos", "no such file, so no read count has been measured");
const rec = JSON.parse(await readFile(file, "utf8"));
const rows = rec.rows ?? [];
if (rows.length < 10) fail("at least 10 held-out photos in proof/results.json", `${rows.length}`);
if (!rec.model || !rec.ran_at) fail("the model name and run time in proof/results.json", `model ${rec.model}, ran_at ${rec.ran_at}`);

const sha = async (f) => createHash("sha256").update(await readFile(f)).digest("hex");
const tuned = new Set();
for (const d of ["spike/photos", "public/samples"]) {
  const dir = path.join(ROOT, d);
  if (existsSync(dir)) for (const f of await readdir(dir)) tuned.add(await sha(path.join(dir, f)));
}
const n = { right: 0, lead: 0, wrong: 0 };
let singleWrong = 0;
for (const r of rows) {
  const p = path.join(ROOT, "proof", "photos", r.file ?? "");
  if (!r.file || !existsSync(p)) fail(`the photo proof/photos/${r.file} behind its row`, "no such file");
  const h = await sha(p);
  if (h !== r.sha256) fail(`${r.file} to be the same photo that was read`, "its sha256 differs from the record");
  if (tuned.has(h)) fail("held-out photos that are not in spike/photos or public/samples", `${r.file} is in both`);
  if ([r.truth, r.read1, r.read2].some((x) => typeof x !== "string" || !x)) fail(`truth, read1 and read2 for ${r.file}`, JSON.stringify(r));
  n[bucket(r.read1, r.read2, r.truth)]++;
  if (norm(r.read1) !== "UNREADABLE" && norm(r.read1) !== norm(r.truth)) singleWrong++;
}
const want = { photos: rows.length, right: n.right, lead: n.lead, wrong: n.wrong, "single-wrong": singleWrong };

// Read one photo again, live. A row recorded as right must not come back as an agreed wrong read.
const one = rows.find((r) => bucket(r.read1, r.read2, r.truth) === "right") ?? rows[0];
const live = await readPhoto(path.join(ROOT, "proof", "photos", one.file));
const bad = shapeProblem(live);
if (bad) fail(`a live second look at ${one.file}`, bad);
const again = bucket(live.body.reads[0].stamp, live.body.reads[1].stamp, one.truth);
if (bucket(one.read1, one.read2, one.truth) === "right" && again === "wrong") fail(`${one.file}, recorded as right, to not read wrong live`, `"${live.body.reads[0].stamp}" twice, truth "${one.truth}"`);

const b = await browser();
const page = await b.newPage();
await page.goto(`${base()}/proof`, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
const saw = {};
for (const k of Object.keys(want)) saw[k] = Number((await page.locator(`[data-proof="${k}"]`).first().innerText({ timeout: 3000 }).catch(() => "NaN")).replace(/[^\d]/g, "") || "NaN");
await b.close();
const off = Object.keys(want).filter((k) => want[k] !== saw[k]);
if (off.length) fail(`/proof to show ${JSON.stringify(want)}`, JSON.stringify(saw));
pass(`${rows.length} held-out photos, ${rec.model}, ${rec.ran_at}: right ${n.right}, to the lead ${n.lead}, wrong ${n.wrong}; one read alone was wrong on ${singleWrong}; /proof shows the same; ${one.file} read again live: ${again}`);
