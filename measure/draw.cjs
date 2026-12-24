// Draws made-up can lids with a stamp on them, from clean to nearly unreadable. These are drawings, not photos of real cans.
// They test the photo read's wiring and its "two reads must match" rule. They say nothing about how well it reads real cans.
// Two sets of 32, always drawn the same way: "practice" chose the prompt and the two models, "fresh" was drawn after that and read once.
// Run: PLAYWRIGHT=/path/to/playwright node measure/draw.cjs fresh   writes measure/made-up-fresh/*.jpg and truth.json
const path = require("node:path"), fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");

const HOW = ["clean", "tilted", "faint", "missing dots", "pressed, no ink", "blurred", "glare", "smudged"];
const SET = process.argv[2] === "practice" ? "practice" : "fresh";
const PRACTICE = [
  ["4193", "24302", "BEST BY 03/15/2027", "6237"],
  ["5286", "19206", "BEST BY 11/08/2026", "2179"],
  ["25114", "0195", "USE BY 01/30/2027", "9189"],
  ["3183", "22184", "BEST BY 08/26/2026", "5038"],
  ["6091", "25254", "BEST BY 06/18/2027", "3368"],
  ["4300", "16089", "USE BY 12/09/2026", "8263"],
  ["5139", "23296", "BEST BY 05/13/2026", "4086"],
  ["6085", "24308", "BEST BY 10/06/2027", "5196"],
];

// The fresh stamps come from a fixed run of numbers, not picked by hand.
let z = 20261224;
const pick = (a, b) => { z = (z * 16807) % 2147483647; return a + (z % (b - a + 1)); };
const two = (n) => String(n).padStart(2, "0"), three = (n) => String(n).padStart(3, "0");
const STAMPS = SET === "practice" ? PRACTICE : HOW.map(() => [
  `${pick(0, 9)}${three(pick(1, 340))}`,
  `${pick(18, 26)}${three(pick(1, 340))}`,
  `${pick(0, 1) ? "BEST BY" : "USE BY"} ${two(pick(1, 12))}/${two(pick(13, 28))}/${pick(2025, 2028)}`,
  `${pick(0, 9)}${three(pick(1, 340))}`,
]);

(async () => {
  const out = path.join(__dirname, `made-up-${SET}`);
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage({ viewport: { width: 900, height: 900 } });
  const truth = {};
  for (let h = 0; h < HOW.length; h++) for (let i = 0; i < 4; i++) {
    const stamp = STAMPS[h][i], name = `${h + 1}-${HOW[h].replace(/\W+/g, "-")}-${i + 1}.jpg`;
    await p.setContent("<body style='margin:0'><canvas width=900 height=900></canvas></body>");
    await p.evaluate(({ stamp, how, seed }) => {
      let s = seed * 7919 + 13; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const G = { 0: "01110100011001110101110011000101110", 1: "00100011000010000100001000010001110", 2: "01110100010000100010001000100011111", 3: "11110000010000101110000010000111110", 4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110", 6: "00110010001000011110100011000101110", 7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110", 9: "01110100011000101111000010001001100", "/": "00001000010001000100010001000010000", B: "11110100011000111110100011000111110", E: "11111100001000011110100001000011111", S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100", Y: "10001100010101000100001000010000100", U: "10001100011000110001100011000101110" };
      const x = document.querySelector("canvas").getContext("2d");
      // table, then lid with pressed rings, then a little noise so nothing is perfectly flat
      x.fillStyle = ["#6b5a46", "#4b5b57", "#7a7a76", "#53514d"][seed % 4]; x.fillRect(0, 0, 900, 900);
      const cx = 450 + (rnd() - 0.5) * 30, cy = 440 + (rnd() - 0.5) * 30;
      const lid = x.createLinearGradient(cx - 350, cy - 350, cx + 350, cy + 350);
      ["#e9ebe6", "#c3c7c1", "#eef0ec", "#b4b9b3", "#d9dcd6"].forEach((c, n) => lid.addColorStop(n / 4, c));
      x.fillStyle = lid; x.beginPath(); x.arc(cx, cy, 370, 0, 7); x.fill();
      for (const r of [360, 338, 322, 300]) { x.strokeStyle = "rgba(60,66,60,.45)"; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 2; x.beginPath(); x.arc(cx + 2, cy + 2, r - 3, 0, 7); x.stroke(); }
      const m = /^([A-Z ]+) (\d.*)$/.exec(stamp), lines = m ? [m[1], m[2]] : [stamp];
      const longest = Math.max(...lines.map((l) => l.length)), q = Math.min(11, 520 / (longest * 6));
      const tilt = how === "tilted" ? (seed % 2 ? 1 : -1) * (0.35 + rnd() * 0.45) : (rnd() - 0.5) * 0.16;
      x.save(); x.translate(cx, cy); x.rotate(tilt);
      if (how === "blurred") x.filter = `blur(${(q * (0.75 + 0.22 * (seed % 4))).toFixed(1)}px)`;
      lines.forEach((line, li) => { for (let c = 0; c < line.length; c++) { const g = G[line[c]]; if (!g) continue; for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) {
        if (g[r * 5 + k] !== "1") continue;
        if (how === "missing dots" && rnd() < 0.18 + 0.07 * (seed % 4)) continue;
        const px = (c * 6 + k - (line.length * 6 - 1) / 2) * q + (rnd() - 0.5) * q * 0.25, py = (r - 3 + (li - (lines.length - 1) / 2) * 11) * q + (rnd() - 0.5) * q * 0.25, R = q * 0.46;
        if (how === "pressed, no ink") { x.fillStyle = "rgba(255,255,255,.75)"; x.beginPath(); x.arc(px + 1.6, py + 1.6, R, 0, 7); x.fill(); x.fillStyle = "rgba(70,76,70,.42)"; x.beginPath(); x.arc(px - 1, py - 1, R, 0, 7); x.fill(); x.fillStyle = "#c9cdc6"; x.beginPath(); x.arc(px, py, R * 0.86, 0, 7); x.fill(); }
        else { x.fillStyle = how === "faint" ? `rgba(40,44,40,${0.2 - 0.035 * (seed % 4)})` : "#17191a"; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill(); }
      } } });
      x.filter = "none";
      if (how === "smudged") for (let n = 0; n < 5 + 3 * (seed % 4); n++) { x.fillStyle = "rgba(30,32,30,.34)"; x.beginPath(); x.ellipse((rnd() - 0.5) * 420, (rnd() - 0.5) * 90, 34 + rnd() * 60, 9 + rnd() * 16, rnd() * 3, 0, 7); x.fill(); }
      x.restore();
      if (how === "glare") { const gx = cx + (rnd() - 0.5) * 200, w = 120 + 40 * (seed % 4), g = x.createRadialGradient(gx, cy, 10, gx, cy, w); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,.96)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 900, 900); }
      const d = x.getImageData(0, 0, 900, 900); for (let n = 0; n < d.data.length; n += 4) { const v = (rnd() - 0.5) * 22; d.data[n] += v; d.data[n + 1] += v; d.data[n + 2] += v; } x.putImageData(d, 0, 0);
      x.fillStyle = "#fff"; x.fillRect(0, 862, 900, 38); x.fillStyle = "#111"; x.font = "20px sans-serif"; x.fillText("Drawing made for a test. Not a photo of a real can.", 16, 888);
    }, { stamp, how: HOW[h], seed: h * 4 + i + (SET === "practice" ? 0 : 400) });
    await p.screenshot({ path: path.join(out, name), type: "jpeg", quality: 82 });
    truth[name] = { stamp, how: HOW[h] };
  }
  fs.writeFileSync(path.join(out, "truth.json"), JSON.stringify(truth, null, 1) + "\n");
  await b.close();
  console.log(Object.keys(truth).length, "drawings");
})();
