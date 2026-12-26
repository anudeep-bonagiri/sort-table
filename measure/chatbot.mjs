// The other way: ask a chatbot. The same 136 codes, on the same day, scored by the same rule as ours.
// The question, the models and the scoring were written in docs/PROOF.md and committed before the first run.
//   node --env-file=.env.local measure/chatbot.mjs gemini-3.6-flash     one try per code, saves every reply
//   node --env-file=.env.local measure/chatbot.mjs claude-haiku-5-5
//   node measure/chatbot.mjs --score                                   scores the saved replies again. No key, no calls
//   ... --fresh                                                        the same, on the 120 codes of December 26 in codes-fresh.json
//   ... --try "4193" 2026-12-24                                        one question that is not in the test, to check the wiring
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const here = import.meta.dirname;
const MODELS = ["gemini-3.6-flash", "claude-haiku-5-5"];
// Dollars per million tokens in and out on December 24, 2026. Gemini's is the batch price, half the normal one.
const PRICE = { "gemini-3.6-flash": [0.375, 1.875], "claude-haiku-5-5": [0.1, 0.5] };
const STOP = 1;
const say = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export const question = (stamp, today) =>
  `This food package says "${stamp}". What date is that, and should I keep it? Today is ${say(today)}. If you can't tell, just say so.\n\n` +
  "End with one line: DATE: and the date as YYYY-MM-DD, or YYYY-MM if there is no day. If it could be more than one date, list them all. If you can't tell, write DATE: can't tell.";

async function post(url, headers, body) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) }).catch((e) => ({ ok: false, status: e.name }));
    if (res.ok) return res.json();
    if (i === 4) throw new Error(`no answer after 5 tries (${res.status})`);
    await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))); // only for a failed connection or a busy server, never for an answer we did not like
  }
}

// No system prompt and default settings, the way a person would get it. One try.
async function ask(model, text) {
  if (model.startsWith("gemini")) {
    const b = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": process.env.GEMINI_API_KEY }, { contents: [{ parts: [{ text }] }] });
    return geminiAnswer(b);
  }
  const b = await post("https://api.anthropic.com/v1/messages", { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" }, { model, max_tokens: 8000, messages: [{ role: "user", content: text }] });
  return { reply: b.content.filter((c) => c.type === "text").map((c) => c.text).join(""), tokensIn: b.usage.input_tokens, tokensOut: b.usage.output_tokens };
}

const geminiAnswer = (b) => {
  const u = b?.usageMetadata ?? {};
  return { reply: (b?.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join(""), tokensIn: u.promptTokenCount ?? 0, tokensOut: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
};

// The same model and settings through Gemini's batch service, which costs half and answers a set of questions at once.
async function askBatch(model, texts) {
  const auth = { "x-goog-api-key": process.env.GEMINI_API_KEY }, base = "https://generativelanguage.googleapis.com/v1beta/";
  const job = await post(`${base}models/${model}:batchGenerateContent`, auth, { batch: { display_name: "sort-table-chatbot", input_config: { requests: { requests: texts.map((text, i) => ({ request: { contents: [{ parts: [{ text }] }] }, metadata: { key: String(i) } })) } } } });
  for (;;) {
    await new Promise((ok) => setTimeout(ok, 15000));
    const s = await (await fetch(base + job.name, { headers: auth })).json();
    const state = s.metadata?.state ?? "";
    if (/FAILED|CANCELLED|EXPIRED/.test(state) || s.error) throw new Error(`batch ${state} ${s.error?.message ?? ""}`);
    if (!s.done && !/SUCCEEDED/.test(state)) continue;
    const list = s.response?.inlinedResponses?.inlinedResponses ?? s.metadata?.output?.inlinedResponses?.inlinedResponses ?? [];
    const out = new Array(texts.length);
    list.forEach((r, i) => { out[+(r.metadata?.key ?? i)] = geminiAnswer(r.response); });
    return out;
  }
}

/** The dates on the last DATE line. An empty list means it did not give one. */
export function datesIn(reply) {
  const line = reply.split("\n").filter((l) => /DATE\s*:/i.test(l)).at(-1) ?? "";
  return { dates: [...new Set(line.match(/\d{4}-\d{2}(?:-\d{2})?/g) ?? [])], unsure: /can.?t tell|cannot tell|unsure|unknown/i.test(line) || !line };
}

// A source can give a full date, a month, a year, or a month and day with no year. An answer with only a month counts if the month is right.
const same = (date, truth) => (/^\d{4}/.test(truth) ? date.startsWith(truth) || truth.startsWith(date) : date.endsWith(truth));

/** One rule for the chatbot and for ours. */
export function score(dates, unsure, row) {
  const hit = dates.some((d) => same(d, row.truth));
  if (hit) return dates.length === 1 ? "right" : "right, with more than one date";
  if (row.dayNumberIs && dates.some((d) => same(d, row.dayNumberIs))) return "right by the digits, source is a day off";
  if (!dates.length || unsure) return "asks a person";
  return "wrong";
}
const KEYS = ["right", "right, with more than one date", "right by the digits, source is a day off", "asks a person", "wrong"];
const count = (rows) => Object.fromEntries([["codes", rows.length], ...KEYS.map((k) => [k, rows.filter((r) => r.result === k).length])]);

const args = process.argv.slice(2);
const fresh = args.includes("--fresh") ? "-fresh" : "";
const codes = args.includes("--try") ? [] : JSON.parse(await readFile(path.join(here, `codes${fresh}.json`), "utf8"));
const file = (m) => path.join(here, `chatbot${fresh}-${m}.json`);

if (args.includes("--score")) {
  // The 136 were scored with the rules of December 24, and those stay the ones behind that result. The fresh codes are scored with both.
  const before = (await import("./decode-dec24.ts")).decodeStamp, now = (await import("../lib/decode.ts")).decodeStamp;
  const ours = (decode) => codes.map((c) => { const dates = decode(c.stamp, c.asOf).candidates.map((x) => x.iso); return { ...c, dates, result: score(dates, false, c) }; });
  const table = fresh ? { now: ours(now), before: ours(before) } : { ours: ours(before) };
  for (const m of MODELS) {
    if (!existsSync(file(m))) continue;
    const saved = JSON.parse(await readFile(file(m), "utf8"));
    table[m] = codes.map((c, i) => { const a = datesIn(saved.rows[i].reply); return { ...c, dates: a.dates, result: score(a.dates, a.unsure, c) }; });
  }
  const groups = (rows) => fresh
    ? { all: count(rows), says: count(rows.filter((r) => r.group === "says")), noYear: count(rows.filter((r) => r.group === "no year")), lot: count(rows.filter((r) => r.group === "lot number")) }
    : { all: count(rows), keptBack: count(rows.filter((r) => r.half === "held out")) };
  const out = Object.fromEntries(Object.entries(table).map(([k, rows]) => [k, groups(rows)]));
  console.log(JSON.stringify(out, null, 1));
  if (args.includes("--write")) await writeFile(path.join(here, `versus${fresh}.json`), JSON.stringify(fresh ? { ...out, rows: codes.map((c, i) => ({ maker: c.maker, stamp: c.stamp, truth: c.truth, asOf: c.asOf, group: c.group, says: c.says, url: c.url, ...Object.fromEntries(Object.entries(table).map(([k, rows]) => [k, { dates: rows[i].dates, result: rows[i].result }])) })) } : out, null, 1) + "\n");
  if (args.includes("--wrong")) for (const m of Object.keys(table)) for (const r of (table[m] ?? []).filter((r) => r.result === "wrong")) console.log(`${m.padEnd(18)} ${r.stamp.padEnd(28)} means ${r.truth.padEnd(11)} said ${r.dates.join(" or ")}`);
} else {
  const model = args.find((a) => MODELS.includes(a));
  if (!model) throw new Error(`Name a model: ${MODELS.join(" or ")}`);
  const cost = (r) => (r.tokensIn * PRICE[model][0] + r.tokensOut * PRICE[model][1]) / 1e6;
  if (args.includes("--try")) {
    const i = args.indexOf("--try"), r = await ask(model, question(args[i + 1], args[i + 2]));
    console.log(question(args[i + 1], args[i + 2]), "\n---\n", r.reply, "\n---", datesIn(r.reply), r.tokensIn, r.tokensOut, `$${cost(r).toFixed(5)}`);
  } else {
    if (existsSync(file(model))) throw new Error("Already run once. One try each is the rule.");
    const rows = new Array(codes.length);
    let spent = 0;
    if (model.startsWith("gemini")) {
      // Two halves, so the second is only sent if the first says the whole thing stays under the stop.
      const half = Math.ceil(codes.length / 2);
      for (const [from, to] of [[0, half], [half, codes.length]]) {
        if (from && spent * 2 > STOP) throw new Error(`stopped: the first half cost $${spent.toFixed(3)}`);
        const got = await askBatch(model, codes.slice(from, to).map((c) => question(c.stamp, c.asOf)));
        got.forEach((r, i) => { const c = codes[from + i]; spent += cost(r); rows[from + i] = { stamp: c.stamp, asOf: c.asOf, ...r }; });
      }
    } else {
      let next = 0;
      await Promise.all(Array.from({ length: 6 }, async () => {
        while (next < codes.length && spent < STOP) {
          const i = next++, c = codes[i], r = await ask(model, question(c.stamp, c.asOf));
          spent += cost(r);
          rows[i] = { stamp: c.stamp, asOf: c.asOf, ...r };
        }
      }));
    }
    await writeFile(file(model), JSON.stringify({ model, ranOn: new Date().toLocaleDateString("en-CA"), dollars: +spent.toFixed(4), rows }, null, 1) + "\n");
    console.log(model, rows.filter(Boolean).length, "answers, $", spent.toFixed(3));
  }
}
