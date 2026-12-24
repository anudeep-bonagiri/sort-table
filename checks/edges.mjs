// edges: what a judge tries next, on a phone 390 px wide. Nothing sent, the wrong file, a photo with no stamp,
// the read service slow then down, the same sample twice.
// The page needs: a photo file input inside #own, a role="alert" message when a read cannot be done,
// aria-busy="true" on something while a read is running, and the sample buttons from the demo check.
// Run: BASE_URL=http://localhost:PORT PLAYWRIGHT=/path/to/playwright node checks/edges.mjs   (6 Gemini reads)
import { base, fail, pass, browser, readPhoto, answer } from "./_lib.mjs";

const empty = await readPhoto(null).catch((e) => fail("the page to answer at BASE_URL", e.message));
if (empty.status !== 400 || typeof empty.body?.error !== "string") fail("HTTP 400 and a plain error from /api/read when no photo is sent", [404, 405, 409].includes(empty.status) && !empty.body ? `HTTP ${empty.status}, the route is not built` : `HTTP ${empty.status} ${JSON.stringify(empty.body)?.slice(0, 100)}`);

const b = await browser();
const done = async (fn, ...a) => { await b.close(); fn(...a); };
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(`${base()}/`, { waitUntil: "networkidle", timeout: 30000 });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth);
  const input = page.locator("#own input[type=file]");
  if (!(await input.count())) await done(fail, "a photo file input under Your own stamp", "none");
  const alert = page.locator("#own [role=alert]");
  const call = page.locator(".verdict .call");
  const blank = await (await b.newPage({ viewport: { width: 640, height: 480 } })).screenshot(); // a real picture with no stamp in it

  // The wrong file: not a picture.
  await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") });
  if (!(await alert.waitFor({ timeout: 10000 }).then(() => true, () => false))) await done(fail, "a message that a text file is not a photo", "no alert in 10 s");
  if (await call.count()) await done(fail, "no verdict for a text file", `"${await call.innerText()}"`);

  // A picture with no stamp: the lead decides, never a guess.
  await input.setInputFiles({ name: "blank.png", mimeType: "image/png", buffer: blank });
  await call.waitFor({ timeout: 45000 }).catch(() => {});
  const blankCall = (await call.innerText().catch(() => "nothing")).trim();
  if (blankCall !== "ASK THE LEAD") await done(fail, "ASK THE LEAD for a picture with no stamp", `"${blankCall}"`);

  // The read service slow, then down: the page shows it is working, then says so, and typing still works.
  await page.route("**/api/read", async (r) => { await new Promise((ok) => setTimeout(ok, 3000)); await r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"down for this check"}' }); });
  await input.setInputFiles({ name: "blank.png", mimeType: "image/png", buffer: blank });
  await page.waitForTimeout(1200);
  if (!(await page.locator('[aria-busy="true"]').count())) await done(fail, "a working sign (aria-busy) while the read is slow", "none after 1.2 s");
  if (!(await alert.filter({ hasText: /photo/i }).waitFor({ timeout: 10000 }).then(() => true, () => false))) await done(fail, "a message that the photo read failed when the service is down", "no alert in 10 s");
  if (await call.count()) await done(fail, "no verdict left on screen when the read failed", `"${await call.innerText()}"`);
  await page.unroute("**/api/read");
  await page.fill("#stamp", "4193");
  await page.selectOption("#food", "can-low-acid");
  if (await call.count()) await done(fail, "a typed 4193 to ask about the can before any KEEP", await call.innerText());
  await answer(page);
  const typed = (await call.innerText({ timeout: 5000 }).catch(() => "nothing")).trim();
  if (typed !== "KEEP") await done(fail, "typing 4193 on a low-acid can to still give KEEP after a failed read", `"${typed}"`);

  // The same sample twice in a row.
  const sample = page.locator("[data-sample]").first();
  if (!(await sample.count())) await done(fail, "a sample photo to tap (data-sample)", "none");
  const tally = () => page.locator(".tally .n").innerText();
  const before = await tally();
  const got = [];
  for (let i = 0; i < 2; i++) {
    const reply = page.waitForResponse((r) => r.url().includes("/api/read"), { timeout: 60000 }).catch(() => null);
    await sample.click();
    const res = await reply;
    if (!res || res.status() !== 200) await done(fail, `tap ${i + 1} on the sample to get HTTP 200 from /api/read`, res ? `HTTP ${res.status()}` : "no request");
    await page.locator('[aria-busy="true"]').waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
    await answer(page);
    got.push((await call.innerText({ timeout: 15000 }).catch(() => "nothing")).trim());
  }
  if (got[0] === "nothing" || got[1] === "nothing") await done(fail, "a verdict after each of two taps on the same sample", got.join(" then "));
  if ((await tally()) !== before) await done(fail, `sample photos to leave the kept tally at ${before}`, await tally());
  const w = await wide();
  if (w > 390) await done(fail, "no sideways scroll at 390 px with a verdict on screen", `page is ${w} px wide`);
  if (errs.length) await done(fail, "no page errors", errs[0]);
  await done(pass, `390 px: text file refused, blank picture gives ASK THE LEAD, slow then down read shows working then an alert, typed 4193 still KEEP, same sample twice gives ${got.join(" then ")}, tally stays ${before}, page ${w} px wide`);
} catch (e) {
  await done(fail, "the edge cases to run to the end", e.message.split("\n")[0]);
}
