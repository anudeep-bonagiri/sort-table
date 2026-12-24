"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CHARTS } from "../../lib/charts.ts";
import { iso, sayDate } from "../../lib/decode.ts";
import { sheetEnd, sheetLines } from "../../lib/sheet.ts";
import { lengthEn, lengthEs, REFUSE, SIGNS } from "./signs.ts";

export default function Printout() {
  const chart = CHARTS[0];
  const [today, setToday] = useState<string | null>(null);
  const [food, setFood] = useState("can-low-acid");

  useEffect(() => {
    const d = new Date();
    setToday(iso(d.getFullYear(), d.getMonth() + 1, d.getDate()));
    const f = new URLSearchParams(window.location.search).get("food");
    if (f && f in SIGNS) setFood(f);
  }, []);

  const sections = [...new Set(chart.rows.map((r) => r.section))];
  const lines = today ? sheetLines(chart, today) : [];
  const sign = SIGNS[food];
  const limit = chart.rows.find((r) => r.id === food)!.limit!;
  const refuse = sign.can ? REFUSE.can : REFUSE.pack;

  return (
    <main className="paper">
      <header className="bar">
        <Link href="/">Sort Table</Link>
        <h1>One page for the table, one for the shelf</h1>
        <p>Volunteers with no phone get this week&apos;s dates. Families see why the food is still on the shelf.</p>
        <label htmlFor="shelf">Which shelf is the sign for?</label>
        <select id="shelf" value={food} onChange={(e) => setFood(e.target.value)}>
          {Object.entries(SIGNS).map(([id, s]) => <option key={id} value={id}>{s.en}</option>)}
        </select>
        <button onClick={() => window.print()} disabled={!today}>Print both pages</button>
        <p className="note">The Spanish has not been checked by a native speaker yet. Ask one before you put the sign up.</p>
      </header>

      <article className="sheet" aria-label="Sort table sheet">
        <h2>Keep it if the best by date is this or later</h2>
        <p className="when">{today && <>Use from <b>{sayDate(today)}</b> to <b>{sayDate(sheetEnd(today))}</b>. Then print a new one.</>}</p>
        <ul className="rules">
          <li><b>Baby food and formula:</b> never past the date.</li>
          <li><b>Cold or frozen food past a &ldquo;use by&rdquo; date:</b> ask the lead.</li>
          <li><b>Older than the date below:</b> ask the lead.</li>
          <li><b>Only a code, like 4193:</b> use the phone or ask the lead.</li>
        </ul>
        <table>
          {sections.map((s) => (
            <tbody key={s}>
              <tr><th colSpan={2} scope="rowgroup">{s}</th></tr>
              {lines.filter((l) => l.row.section === s).map(({ row, oldest, words }) => (
                <tr key={row.id}>
                  <td>{row.label}{row.examples && <small>{row.examples}</small>}</td>
                  {oldest
                    ? <td className="date" data-row={row.id} data-oldest={oldest}>{sayDate(oldest)}</td>
                    : <td>{words}</td>}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <p className="from">Dates worked out by code from the {chart.publisher} chart, &ldquo;Shelf Life After Expiration Date&rdquo;. This is what the chart allows, not a test of the food. This page does not know about recalls. {chart.url}</p>
      </article>

      <article className="sheet sign" aria-label="Shelf sign">
        <div lang="en">
          <p className="foods">{sign.en}</p>
          <h2>&ldquo;Best by&rdquo; is not the last day to eat it.</h2>
          <p>It is the maker&apos;s date for best quality. The {chart.publisher} chart allows up to</p>
          <p className="long"><b>{lengthEn(limit.amount, limit.unit)}</b> after the date.</p>
          <p>{refuse.en}</p>
        </div>
        <div lang="es">
          <p className="foods">{sign.es}</p>
          <h2>&ldquo;Best by&rdquo; no es el último día para comerlo.</h2>
          <p>Es la fecha de mejor calidad según el fabricante. La tabla del {chart.publisher} permite estos alimentos hasta</p>
          <p className="long"><b>{lengthEs(limit.amount, limit.unit)}</b> después de la fecha.</p>
          <p>{refuse.es}</p>
        </div>
        <p className="baby"><b>Baby food and formula: never past the date.</b><br /><b lang="es">Comida para bebé y fórmula: nunca después de la fecha.</b></p>
        <p className="from">{chart.url}</p>
      </article>
    </main>
  );
}
