// Packs built to fool it: an old printed date, in ways makers print them, next to a newer looking code. None may come out as KEEP,
// even when the person says the pack does not look old.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHARTS } from "./charts.ts";
import { decodeStamp } from "./decode.ts";
import { decide } from "./decide.ts";
import { pickStamp } from "./stamp.ts";

const TODAY = "2026-12-24", chart = CHARTS[0];
const OLD = ["BEST BY 03/15/2019", "BEST BY 03/15/19", "BEST BY MAR 15 2019", "BEST BY 15MAR2019", "BEST BY MAR 19", "BEST BY MAR2019", "BEST BY 03/19", "BEST BY 0319", "BEST BY 031519", "BEST BY 2019 MAR 15", "BEST BY MARCH 2019", "BEST BY 3-19", "BEST BY 15.03.2019", "B.B. 15MAR19", "BB031519", "BBE 15 03 2019", "BEST USED BY 03/15/19", "USE OR FREEZE BY 03/15/19", "EXP. 03/15/19", "EXP03/15/19", "USE BY: 03 15 19", "SELL BY 3/15", "ENJOY BY 03/15/19", "FRESH UNTIL MAR 15", "BEST BUY 03/15/19", "USE THRU 03/15/19", "BEST BY MAR1519", "BEST BY 03 15 19", "03/15/19", "MAR 15 19", "15 MAR 2019", "2019-03-15", "2019 03 15", "15.03.19", "031519"];
const NEW = ["5193", "6103", "25193", "4193 10:22", "25 193", "12/22/2027", "JUN 10 2026", "10JUN2026", "L5193", "10:22", "LOT 5193", "B26127", "LOT 26127", "061526", "061526B1", "061527", "T061527C", "20270615", "087 FEB 16 26 1", "5193KT70", "K6069C1", "20260615", "OCT1526EHC3", "MFG 06/15/26", "51-4114", "JUN 2027", "06/2027"];
const FOODS = ["can-low-acid", "boxed", "baby", "milk"].map((id) => chart.rows.find((r) => r.id === id)!);

test("an old date beside a newer code is never KEEP", () => {
  let packs = 0;
  for (const old of OLD) for (const code of NEW) {
    const words = old.split(" ").reduce<string[]>((a, w) => (a.length && /^(BEST|USE|SELL|BY|OR|FREEZE)$/.test(w) ? [...a.slice(0, -1), `${a[a.length - 1]} ${w}`] : [...a, w]), []);
    for (const stamp of [pickStamp([old, code], TODAY), pickStamp([code, old], TODAY), pickStamp([...words, code], TODAY), `${old} ${code}`, `${code} ${old}`]) {
      for (const row of FOODS) {
        packs++;
        const d = decide(decodeStamp(stamp, TODAY), row, chart, TODAY, { look: "no", recall: { state: "none", feedDate: TODAY, open: [] } });
        assert.notEqual(d.call, "KEEP", `${old} beside ${code} on ${row.id}, read as "${stamp}"`);
      }
    }
  }
  assert.ok(packs > 16000, String(packs));
});
