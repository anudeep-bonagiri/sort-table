// demo: a stranger taps the drawn can, confirms it, says it does not look old, and sees Read / Worked out / Chart and a verdict. With two charts, switching the chart changes the verdict.
// The page needs: sample photo buttons marked data-sample (the first one is the demo can), the verdict panel
// (.verdict .call and its rows, as built today) and the chart picker (select with the label "Shelf-life chart", drawn only when there are two charts).
// Run: BASE_URL=http://localhost:PORT PLAYWRIGHT=/path/to/playwright node checks/demo.mjs   (2 Gemini reads)
import { base, fail, pass, browser, norm, answer } from "./_lib.mjs";

const b = await browser();
const done = async (fn, ...a) => { await b.close(); fn(...a); };
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(`${base()}/`, { waitUntil: "networkidle", timeout: 30000 });

  const sample = page.locator("[data-sample]").first();
  if (!(await sample.count())) await done(fail, "a sample photo to tap on the page (data-sample)", `none. Page says "${(await page.locator(".strip .photo").innerText().catch(() => "")).trim()}"`);
  const answer = page.waitForResponse((r) => r.url().includes("/api/read") && r.request().method() === "POST", { timeout: 60000 }).catch(() => null);
  await sample.scrollIntoViewIfNeeded();
  await sample.click();
  const res = await answer;
  if (!res || res.status() !== 200) await done(fail, "the tap to send the photo to /api/read and get HTTP 200", res ? `HTTP ${res.status()}` : "no request in 60 s");
  const read = await res.json();
  if (!read.agreed) await done(fail, "the two reads of the first sample to agree", JSON.stringify(read.reads));

  const call = page.locator(".verdict .call");
  if (await call.count()) await done(fail, "no verdict before a person confirms what the AI read", await call.innerText());
  await answer(page);
  await call.waitFor({ timeout: 15000 }).catch(() => {});
  const rows = (await page.locator(".verdict .row").allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
  const first = (await call.innerText().catch(() => "")).trim();
  if (!["KEEP", "CHECK", "TOSS"].includes(first)) await done(fail, "KEEP, CHECK or TOSS for the first sample", `"${first}"`);
  if (!rows[0] || !/AI, from/i.test(rows[0]) || !norm(rows[0]).includes(norm(read.stamp))) await done(fail, `a Read row tagged as read by AI showing "${read.stamp}"`, `"${rows[0]}"`);
  const date = /(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/.exec(rows[1] ?? "");
  if (!date || !/code/i.test(rows[1])) await done(fail, "a Worked out row tagged code with a date", `"${rows[1]}"`);
  if (!rows[2] || !/chart/i.test(rows[2])) await done(fail, "a Chart row with the chart line", `"${rows[2]}"`);

  const pick = page.getByLabel("Shelf-life chart");
  if (!(await pick.count())) {
    if (errs.length) await done(fail, "no page errors", errs[0]);
    await done(pass, `Read "${read.stamp}" from the drawn can, worked out ${date[0]}, ${first}. One chart, so no chart switch to test`);
  }
  const charts = await pick.locator("option:not([disabled])").evaluateAll((o) => o.map((x) => ({ v: x.value, t: x.textContent })));
  if (charts.length < 2) await done(fail, "two published charts to switch between", `${charts.length}: ${charts.map((c) => c.t).join(", ")}`);
  await pick.selectOption(charts[1].v);
  await page.waitForTimeout(500);
  const second = (await call.innerText().catch(() => "")).trim();
  const chartRow = (await page.locator(".verdict .row").nth(2).innerText().catch(() => "")).replace(/\s+/g, " ");
  if (chartRow === rows[2]) await done(fail, "the Chart row to name the second chart after the switch", `unchanged "${chartRow}"`);
  if (second === first || !second) await done(fail, `the verdict to change from ${first} under "${charts[1].t}"`, `"${second}"`);
  if (errs.length) await done(fail, "no page errors", errs[0]);
  await done(pass, `Read "${read.stamp}" from a sample photo, worked out ${date[0]}, ${first} under "${charts[0].t}", ${second} under "${charts[1].t}"`);
} catch (e) {
  await done(fail, "the demo to run start to finish", e.message.split("\n")[0]);
}
