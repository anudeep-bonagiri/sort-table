// paper: the printout is two pages, the sheet's dates match the phone's verdict, and the sign carries both languages.
// Run: BASE_URL=http://localhost:3000 PLAYWRIGHT=/path/to/playwright node checks/paper.mjs
import { base, browser, fail, pass } from "./_lib.mjs";

const b = await browser();
const stop = async (fn, ...a) => { await b.close(); fn(...a); };
const page = await b.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

// A stranger's way in: from the first page, by a link.
await page.goto(base(), { waitUntil: "networkidle", timeout: 45000 });
const way = page.locator('a[href*="/print"]').first();
if (!(await way.count())) await stop(fail, "a link to the printout on the page", "none");
await way.click();
await page.waitForURL(/\/print/, { timeout: 15000 });
await page.locator("[data-oldest]").first().waitFor({ timeout: 10000 }).catch(() => {});

const rows = await page.locator("[data-oldest]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.row, oldest: e.dataset.oldest })));
if (rows.length < 10) await stop(fail, "at least 10 lines with a date on the sheet", rows.length);
if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) await stop(fail, "no sideways scroll at 390 px", "sideways scroll");
const text = await page.locator("body").innerText();
if (/\bsafe\b|\bexpired\b/i.test(text)) await stop(fail, 'no "safe" or "expired" on the printout', "one of them");
if (!(await page.locator('.sign [lang="es"]').count())) await stop(fail, "Spanish on the shelf sign", "none");

const pdf = (await page.pdf({ format: "Letter", preferCSSPageSize: true })).toString("latin1");
const pages = (pdf.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
if (pages !== 2) await stop(fail, "a printout of 2 pages", `${pages}`);

// Every printed date, typed into the phone screen the same day, must give KEEP.
for (const r of rows) {
  await page.goto(`${base()}/?stamp=${encodeURIComponent(`BEST BY ${r.oldest}`)}&food=${r.id}`, { waitUntil: "load" });
  const call = (await page.locator(".verdict .call").innerText({ timeout: 10000 }).catch(() => "nothing")).trim();
  if (call !== "KEEP") await stop(fail, `${r.id} dated ${r.oldest} to be KEEP on the phone too`, call);
}
if (errors.length) await stop(fail, "no page errors", errors[0]);
await stop(pass, `the printout is 2 pages, English and Spanish, and all ${rows.length} dates on the sheet are KEEP on the phone`);
