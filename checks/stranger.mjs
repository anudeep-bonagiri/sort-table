// stranger: a fresh clone in a temporary folder installs, passes its tests and runs with no key, using only what the README says.
// With no key the page still gives a verdict for a typed stamp and says the photo read is not connected. No Gemini call is made.
// Run: PLAYWRIGHT=/path/to/playwright node checks/stranger.mjs   (starts and stops its own server; BASE_URL is not used)
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ROOT, fail, pass, browser } from "./_lib.mjs";

const tmp = mkdtempSync(path.join(tmpdir(), "sort-table-stranger-"));
const dir = path.join(tmp, "sort-table");
const port = 5700 + Math.floor(Math.random() * 200);
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/GEMINI|SUPABASE|GOOGLE/.test(k)));
let server = null, b = null;
const done = async (fn, ...a) => {
  if (b) await b.close().catch(() => {});
  if (server) try { process.kill(-server.pid, "SIGTERM"); } catch {}
  rmSync(tmp, { recursive: true, force: true });
  fn(...a);
};
const run = (cmd, args, ms) => execFileSync(cmd, args, { cwd: dir, env, timeout: ms, stdio: "pipe" }).toString();
const t0 = Date.now();
try {
  execFileSync("git", ["clone", "--quiet", ROOT, dir], { stdio: "pipe" });
  const readme = readFileSync(path.join(dir, "README.md"), "utf8");
  for (const cmd of ["npm install", "npm test", "npm run dev"]) if (!readme.includes(cmd)) await done(fail, `the README to give the command "${cmd}"`, "it is not there");
  if (!/GEMINI_API_KEY/.test(readme) || !/\.env\.local/.test(readme) || !/not connected/i.test(readme)) await done(fail, "the README to say where GEMINI_API_KEY goes (.env.local) and that without it the photo read shows not connected", "one of those is missing");

  try { run("npm", ["install", "--no-audit", "--no-fund"], 50000); } catch (e) { await done(fail, "npm install to finish in 50 s", String(e.stderr || e.message).slice(-200)); }
  let tests;
  try { tests = /ℹ pass (\d+)/.exec(run("npm", ["test"], 20000))?.[1]; } catch (e) { await done(fail, "npm test to pass in the clone", String(e.stdout || e.message).slice(-200)); }

  server = spawn("npm", ["run", "dev", "--", "-p", String(port)], { cwd: dir, env, detached: true, stdio: "ignore" });
  const url = `http://localhost:${port}`;
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { await new Promise((ok) => setTimeout(ok, 500)); up = await fetch(url, { signal: AbortSignal.timeout(20000) }).then((r) => r.ok, () => false); }
  if (!up) await done(fail, "npm run dev to serve the page within 20 s", "no answer");

  const res = await fetch(`${url}/api/read`, { method: "POST", body: new FormData(), signal: AbortSignal.timeout(20000) });
  const body = await res.json().catch(() => null);
  if (res.status !== 503 || !/not connected/i.test(body?.error ?? "")) await done(fail, 'POST /api/read with no key to answer HTTP 503 "not connected"', `HTTP ${res.status} ${JSON.stringify(body)?.slice(0, 100)}`);

  b = await browser();
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${url}/?stamp=4193&food=can-low-acid`, { waitUntil: "networkidle", timeout: 30000 });
  const call = (await page.locator(".verdict .call").innerText({ timeout: 10000 }).catch(() => "nothing")).trim();
  if (call !== "KEEP") await done(fail, "the typed stamp 4193 on a low-acid can to give KEEP with no key", `"${call}"`);
  const text = await page.locator("body").innerText();
  if (!/photo read[^.]{0,20}not connected/i.test(text)) await done(fail, 'the page to say the photo read is "not connected" with no key', "no such words");
  await done(pass, `fresh clone: install and ${tests} tests pass, no-key page gives KEEP for typed 4193 and says photo read not connected, /api/read answers 503, ${Math.round((Date.now() - t0) / 1000)} s`);
} catch (e) {
  await done(fail, "the clone to install and run", String(e.message).split("\n")[0]);
}
