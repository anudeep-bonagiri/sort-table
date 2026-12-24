// core: a real stamp photo, posted to the app, is read twice by Gemini, and no agreed read is wrong.
// Uses 3 hand-labelled photos from spike/photos/truth.json, so 6 Gemini reads.
// Run: BASE_URL=http://localhost:PORT node checks/core.mjs
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT, fail, pass, readPhoto, shapeProblem, bucket, isPhoto } from "./_lib.mjs";

const empty = await readPhoto(null).catch((e) => fail("the page to answer at BASE_URL", e.message));
// Next answers 404, 405 or an empty 409 when no route takes the form post.
if ([404, 405].includes(empty.status) || (empty.status === 409 && !empty.body)) fail("POST /api/read to exist and read a photo with Gemini", `HTTP ${empty.status}, the route is not built`);
if (empty.status === 503) fail("Gemini to be connected on the server", `HTTP 503 ${empty.body?.error ?? ""}`);
if (empty.status !== 400 || typeof empty.body?.error !== "string") fail("HTTP 400 with a plain error when no photo is sent", `HTTP ${empty.status} ${JSON.stringify(empty.body)?.slice(0, 120)}`);

const dir = path.join(ROOT, "spike", "photos");
const truthFile = path.join(dir, "truth.json");
const truth = existsSync(truthFile) ? JSON.parse(await readFile(truthFile, "utf8")) : {};
const files = Object.keys(truth).filter((f) => isPhoto(f) && existsSync(path.join(dir, f))).sort();
if (files.length < 3) fail("at least 3 real stamp photos in spike/photos/ with their true text in truth.json", `${files.length}`);

const counts = { right: 0, lead: 0, wrong: 0 };
const seen = [];
for (const f of files.slice(0, 3)) {
  const r = await readPhoto(path.join(dir, f));
  const bad = shapeProblem(r);
  if (bad) fail(`two Gemini reads for ${f}`, bad);
  const k = bucket(r.body.reads[0].stamp, r.body.reads[1].stamp, truth[f]);
  if ((k !== "lead") !== r.body.agreed) fail(`"agreed" to say whether the two reads of ${f} match`, `agreed ${r.body.agreed} for "${r.body.reads[0].stamp}" and "${r.body.reads[1].stamp}"`);
  counts[k]++;
  seen.push(`${f} "${r.body.reads[0].stamp}"/"${r.body.reads[1].stamp}" truth "${truth[f]}" ${k}`);
}
const line = `3 photos, 6 reads: right ${counts.right}, to the lead ${counts.lead}, wrong ${counts.wrong} (${seen.join("; ")})`;
if (counts.wrong > 0 || counts.right < 2) fail("0 agreed reads that are wrong and at least 2 of 3 right", line);
pass(line);
