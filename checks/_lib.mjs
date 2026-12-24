// Shared by the checks. No keys are read here: the server holds them.
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");

// BASE_URL may carry a path (the live link sits under /hackathon/forgehacks), so join by hand.
export function base() {
  const b = process.env.BASE_URL;
  if (!b) fail("BASE_URL to be set to the page address", "nothing");
  return b.replace(/\/+$/, "");
}

export function fail(expected, saw) {
  console.log(`FAIL: expected ${expected}; saw ${saw}`);
  process.exit(1);
}
export function pass(line) {
  console.log(`PASS: ${line}`);
  process.exit(0);
}

export async function browser() {
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
  return chromium.launch({ channel: "chrome" });
}

// Same rule as the spike: case and spacing do not count, everything else does.
export const norm = (s) => String(s ?? "").toUpperCase().replace(/\s+/g, " ").trim();

const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic" };
export const isPhoto = (f) => f.split(".").pop().toLowerCase() in MIME;

// POST one photo to /api/read as form field "photo". Returns { status, body }.
export async function readPhoto(file, bytes) {
  const form = new FormData();
  if (file) {
    const data = bytes ?? (await readFile(file));
    form.append("photo", new Blob([data], { type: MIME[file.split(".").pop().toLowerCase()] }), path.basename(file));
  }
  const res = await fetch(`${base()}/api/read`, { method: "POST", body: form, signal: AbortSignal.timeout(60000) });
  let body = null;
  try { body = await res.json(); } catch {}
  return { status: res.status, body };
}

// What /api/read must answer for a photo: two reads, and the stamp only when they agree.
export function shapeProblem(r) {
  const b = r.body;
  if (r.status !== 200) return `HTTP ${r.status} ${JSON.stringify(b)?.slice(0, 120)}`;
  if (!b || !Array.isArray(b.reads) || b.reads.length !== 2 || b.reads.some((x) => typeof x?.stamp !== "string")) return `no two reads in ${JSON.stringify(b)?.slice(0, 120)}`;
  if (typeof b.agreed !== "boolean") return "no agreed true or false";
  return null;
}

// right: both reads agree and match the truth. lead: they differ or say UNREADABLE. wrong: they agree and are not the truth.
export function bucket(read1, read2, truth) {
  const a = norm(read1), b = norm(read2);
  if (a !== b || a === "UNREADABLE" || a === "") return "lead";
  return a === norm(truth) ? "right" : "wrong";
}

// A photo read is confirmed first, and a bare code is looked at first. This gives the honest answers for an item in good shape.
export async function answer(page) {
  for (const name of ["Yes, both are right", "No"]) {
    const b = page.getByRole("button", { name, exact: true });
    if (await b.waitFor({ timeout: 2500 }).then(() => true, () => false)) {
      await page.waitForTimeout(800); // the page ignores a tap that comes too soon after the question appears
      await b.click();
    }
  }
}
