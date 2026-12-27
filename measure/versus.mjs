// Draws docs/media/ours-vs-theirs.png from measure/versus.json, in the page's own colours, fonts and ink dots.
// Run: node measure/chatbot.mjs --score --write && PLAYWRIGHT=/path/to/playwright node measure/versus.mjs
//   ... measure/versus.mjs new     draws docs/media/new-codes.png from the 267 codes of December 26
import { readFile } from "node:fs/promises";
import { createRequire, stripTypeScriptTypes } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = async (f) => JSON.parse(await readFile(path.join(root, "measure", f), "utf8"));
const fresh = process.argv.includes("new");
const add = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]));
const v = fresh ? null : await read("versus.json"), [one, two] = fresh ? [await read("versus-fresh.json"), await read("versus-second.json")] : [];
const both = (k) => ({ all: add(one[k].all, two[k].all), says: add(one[k].says, two[k].says) });
const [ours, gem, haiku] = fresh ? [both("before"), both("gemini-3.6-flash"), both("claude-haiku-5-5")] : [v.ours, v["gemini-3.6-flash"], v["claude-haiku-5-5"]];
const right = (x) => x.right + x["right, with more than one date"] + x["right by the digits, source is a day off"];
const [sentA, sentB] = [gem.all["asks a person"], haiku.all["asks a person"]], sent = sentA === sentB ? `${sentA}` : `${sentA} and ${sentB}`;
const small = fresh
  ? `Companies it had never met. One try each, Dec 26, 2026. On the ${ours.says.codes} where the source says what the code means: ${ours.says.wrong}, ${gem.says.wrong} and ${haiku.says.wrong}.`
  : `Real date codes, most from FDA recalls. One try each, Dec 24, 2026. On the ${ours.keptBack?.codes} not used for tuning: ${ours.keptBack?.wrong}, ${gem.keptBack?.wrong} and ${haiku.keptBack?.wrong}.`;
const dots = stripTypeScriptTypes(await readFile(path.join(root, "app/scene/dots.ts"), "utf8")).replace(/^export /gm, "");
const font = async (f) => `data:font/woff2;base64,${(await readFile(path.join(root, "node_modules", f))).toString("base64")}`;
const mono = await font("@fontsource-variable/martian-mono/files/martian-mono-latin-wdth-normal.woff2");
const [plain, bold] = [await font("@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2"), await font("@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2")];

const lid = (n, name, cls) => `<div class="lid ${cls}"><canvas width="620" height="620" data-n="${n}"></canvas><b>${name}</b></div>`;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:M;src:url(${mono});font-weight:100 800;font-stretch:75% 112.5%}
@font-face{font-family:A;src:url(${plain});font-weight:400}@font-face{font-family:A;src:url(${bold});font-weight:700}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:800px;background:#17663b;color:#f1e8d0;font-family:A;position:relative;overflow:hidden}
h1{position:absolute;top:46px;left:0;right:0;text-align:center;font:800 66px/1.1 M;font-stretch:75%;letter-spacing:-.02em;word-spacing:-.3em;transform:rotate(-1deg)}
.lids{position:absolute;top:150px;left:0;right:0;display:flex;justify-content:center;gap:40px}
.lid{width:340px;text-align:center;position:relative}.lid canvas{width:340px;height:340px;display:block}
.lid b{position:relative;display:inline-block;margin-top:-34px;padding:12px 18px 13px;font:800 27px/1.1 M;font-stretch:75%;letter-spacing:-.01em;word-spacing:-.3em;white-space:nowrap;background:#f1e8d0;color:#10140f;box-shadow:0 3px 0 rgba(16,20,15,.3)}
.ours b{background:#ff6fa5;transform:rotate(-3deg);font-size:36px;border-radius:4px;margin-top:-42px}
.lid:nth-child(2) b{transform:rotate(1deg)}.lid:nth-child(3) b{transform:rotate(-1deg)}
.strip{position:absolute;left:52px;right:52px;bottom:40px;background:#f1e8d0;color:#10140f;padding:36px 34px 28px;transform:rotate(.35deg);
clip-path:polygon(0 9px,4% 3px,9% 11px,15% 2px,22% 9px,28% 4px,35% 12px,43% 3px,50% 9px,58% 2px,64% 11px,72% 4px,79% 12px,86% 3px,93% 9px,100% 2px,100% 100%,0 100%)}
.strip p{font-size:27px;line-height:1.3;text-wrap:pretty}.strip p+p{font-size:20px;margin-top:10px}
</style><h1>Wrong dates, out of ${ours.all.codes} ${fresh ? "new " : ""}codes</h1>
<div class="lids">${lid(ours.all.wrong, "Sort Table", "ours")}${lid(gem.all.wrong, "Ask Gemini Flash", "")}${lid(haiku.all.wrong, "Ask Claude Haiku", "")}</div>
<div class="strip"><p><strong>What ours gives up:</strong> ${ours.all["asks a person"]} go to a person. The chatbots send ${sent}, and get more dates right: ${right(gem.all)} and ${right(haiku.all)}, ours ${right(ours.all)}.</p>
<p>${small}</p></div>
<script>${dots}
for (const c of document.querySelectorAll("canvas")) {
  const x = c.getContext("2d"), n = c.dataset.n; x.scale(2, 2);
  x.fillStyle = "rgba(16,20,15,.28)"; x.beginPath(); x.arc(157, 162, 146, 0, 7); x.fill();
  x.fillStyle = "#D5D9D2"; x.strokeStyle = "#10140F"; x.lineWidth = 4; x.beginPath(); x.arc(155, 153, 146, 0, 7); x.fill(); x.stroke();
  for (const [r, s, w] of [[132, "#8b918a", 2.5], [128, "#fbfcfa", 2.5], [120, "#aab0a8", 1.5]]) { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); x.arc(155, 153, r, 0, 7); x.stroke(); }
  x.translate(155, 146); x.fillStyle = "#10140F"; drawStamp(x, [n], n.length > 1 ? 18 : 22, 1e9, () => 0);
}
</script>`;

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1.5 });
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: path.join(root, fresh ? "docs/media/new-codes.png" : "docs/media/ours-vs-theirs.png") });
await b.close();
