// Spike: read each stamp photo twice with Gemini and count right, unsure and wrong.
// Needs GEMINI_API_KEY in the environment (.env.local) and real photos in spike/photos/
// with spike/photos/truth.json: { "can1.jpg": "4193", ... } holding the true stamp text.
// Run: node --env-file=.env.local spike/gemini.mjs
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("GEMINI_API_KEY is not set. Run `hack secret set GEMINI_API_KEY`, then `hack secret env`.");
  process.exit(1);
}
const dir = path.join(import.meta.dirname, "photos");
const truthFile = path.join(dir, "truth.json");
if (!existsSync(truthFile)) {
  console.error("spike/photos/truth.json is missing. Add 10 real stamp photos to spike/photos/ and write the true stamp text for each in truth.json.");
  process.exit(1);
}
const truth = JSON.parse(await readFile(truthFile, "utf8"));
const files = (await readdir(dir)).filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f) && f in truth);
if (!files.length) {
  console.error("No photo in spike/photos/ is named in truth.json.");
  process.exit(1);
}

const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const PROMPT =
  'Copy the date stamp exactly as printed. If you cannot read it, say UNREADABLE. ' +
  'Also name the food type in a few words. Reply as JSON: {"stamp": "...", "food": "..."}';
const mime = (f) => ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic" })[f.split(".").pop().toLowerCase()];

async function read(file) {
  const data = (await readFile(path.join(dir, file))).toString("base64");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime(file), data } }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(60000),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Gemini said HTTP ${res.status}: ${body.error?.message || "no message"}`);
  return JSON.parse(body.candidates[0].content.parts[0].text);
}
const norm = (s) => String(s).toUpperCase().replace(/\s+/g, " ").trim();

let right = 0, unsure = 0, wrong = 0;
const t0 = Date.now();
for (const f of files) {
  let a, b;
  try {
    a = await read(f);
    b = await read(f);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const sa = norm(a.stamp), sb = norm(b.stamp), t = norm(truth[f]);
  let bucket;
  if (sa !== sb || sa === "UNREADABLE") { bucket = "UNSURE (goes to ask the lead)"; unsure++; }
  else if (sa === t) { bucket = "RIGHT"; right++; }
  else { bucket = "WRONG WITH CONFIDENCE"; wrong++; }
  console.log(`${f}: truth "${t}" | read 1 "${sa}" | read 2 "${sb}" | food "${a.food}" | ${bucket}`);
}
const n = files.length;
console.log(`model ${model}, ${n} photos, ${2 * n} reads, ${Math.round((Date.now() - t0) / 1000)} s`);
console.log(`right ${right}, unsure ${unsure}, wrong with confidence ${wrong}`);
// Kill lines from docs/DECISIONS.md, scaled to 10 photos: fewer than 8 right, or any wrong with confidence.
const kill = wrong >= 1 || right < Math.ceil(n * 0.8);
console.log(kill ? "KILL: the read does not meet the bar. Drop or change the idea." : "PASS: the double read meets the bar.");
process.exit(kill ? 1 : 0);
