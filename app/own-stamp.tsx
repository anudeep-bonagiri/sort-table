"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CHARTS } from "../lib/charts.ts";
import { decodeStamp, iso, sayDate, KIND_LABEL } from "../lib/decode.ts";
import { judge } from "../lib/verdict.ts";
import type { RecallResult } from "../lib/recall.ts";
import { usePhotoRead, PHOTO_READ_WHY } from "./photo-read.ts";

const CALL_WORDS = { KEEP: "KEEP", CHECK: "CHECK", TOSS: "TOSS", ASK: "ASK THE LEAD" } as const;

// Typed examples so the screen can be tried without an item in hand. They are not photos and never count in the tally.
const EXAMPLES = [
  { stamp: "4193", row: "can-low-acid" },
  { stamp: "BEST BY 12/22/2026", row: "dry-staples" },
  { stamp: "USE BY 11/30/2026", row: "yogurt" },
  { stamp: "1234", row: "can-low-acid" },
  { stamp: "A70319R 23:16", row: "boxed" },
];

function localToday(): string {
  const d = new Date();
  return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export default function OwnStamp() {
  const [today, setToday] = useState<string | null>(null);
  const [chartId, setChartId] = useState(CHARTS[0].id);
  const [stamp, setStamp] = useState("");
  const [rowId, setRowId] = useState("");
  const [isExample, setIsExample] = useState(false);
  const [tally, setTally] = useState(0);
  const photoRead = usePhotoRead();
  const [brand, setBrand] = useState("");
  const [product, setProduct] = useState("");
  const [recall, setRecall] = useState<{ state: "idle" | "loading" } | { state: "done"; data: RecallResult } | { state: "error"; message: string }>({ state: "idle" });

  const tallyKey = today ? `sort-table-tally-${today}` : null;
  useEffect(() => {
    setToday(localToday());
    // A link can carry an example: /?stamp=4193&food=can-low-acid. It is treated as an example and never counts.
    const q = new URLSearchParams(window.location.search);
    if (q.get("stamp")) {
      setStamp(q.get("stamp")!);
      setRowId(q.get("food") ?? "");
      setIsExample(true);
    }
  }, []);
  useEffect(() => {
    if (tallyKey) setTally(Number(localStorage.getItem(tallyKey) ?? 0));
  }, [tallyKey]);

  const chart = CHARTS.find((c) => c.id === chartId)!;
  const row = chart.rows.find((r) => r.id === rowId) ?? null;
  const sections = useMemo(() => [...new Set(chart.rows.map((r) => r.section))], [chart]);
  const decoded = today && stamp.trim() ? decodeStamp(stamp, today) : null;
  const verdict = today && decoded && row ? judge(decoded, row, today) : null;

  function next() {
    if (verdict?.pastPrintedKept && !isExample && tallyKey) {
      localStorage.setItem(tallyKey, String(tally + 1));
      setTally(tally + 1);
    }
    setStamp("");
    setRowId("");
    setIsExample(false);
    setBrand("");
    setProduct("");
    setRecall({ state: "idle" });
  }

  async function checkRecall() {
    setRecall({ state: "loading" });
    try {
      const res = await fetch(`/api/recall?brand=${encodeURIComponent(brand)}&product=${encodeURIComponent(product)}`);
      const body = await res.json();
      setRecall(res.ok ? { state: "done", data: body } : { state: "error", message: body.error });
    } catch {
      setRecall({ state: "error", message: "FDA data could not be reached from this phone." });
    }
  }

  return (
    <main id="own" className="own" tabIndex={-1}>
      <header>
        <h2 className="title">Your own stamp</h2>
        <span className="today">{today ? `Today: ${sayDate(today)}` : ""}</span>
      </header>

      <section>
        <h2>Chart in use</h2>
        <select aria-label="Shelf-life chart" value={chartId} onChange={(e) => setChartId(e.target.value)}>
          {CHARTS.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          {CHARTS.length < 2 && <option disabled>Second chart: not added yet</option>}
        </select>
        <p className="hint">Copied line by line from the published chart. The pantry lead picks the chart.</p>
        <a className="source" href={chart.url} target="_blank" rel="noopener noreferrer">{chart.publisher}: {chart.title}</a>
      </section>

      <section>
        <h2>The item</h2>
        <p className="notice">{PHOTO_READ_WHY[photoRead]} Type the stamp exactly as printed on the item.</p>
        <label htmlFor="stamp">Date stamp</label>
        <input id="stamp" className="stamp" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="4193" value={stamp}
          onChange={(e) => { setStamp(e.target.value); setIsExample(false); }} />
        <label htmlFor="food">Food type (chart line)</label>
        <select id="food" value={rowId} onChange={(e) => setRowId(e.target.value)}>
          <option value="">Pick the food type</option>
          {sections.map((s) => (
            <optgroup key={s} label={s}>
              {chart.rows.filter((r) => r.section === s).map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {row?.examples && <p className="hint">Examples: {row.examples}</p>}
        <p className="hint" style={{ marginTop: "0.9rem" }}>No item in hand? Try a typed example. These are not photos and do not count in the tally.</p>
        <div className="chips">
          {EXAMPLES.map((ex) => (
            <button key={ex.stamp} className="chip" onClick={() => { setStamp(ex.stamp); setRowId(ex.row); setIsExample(true); }}>{ex.stamp}</button>
          ))}
        </div>
      </section>

      {decoded && !row && (
        <section><p className="why" style={{ margin: 0 }}>Pick the food type to get a verdict.</p></section>
      )}

      {decoded && row && verdict && (
        <section className={`verdict ${verdict.call}`} aria-live="polite">
          <p className="call">{CALL_WORDS[verdict.call]}</p>
          <p className="why">{verdict.why}</p>
          <dl>
            <div className="row">
              <dt>Read <span className="tag">{isExample ? "typed example" : "typed by you"}</span></dt>
              <dd className="mono">{decoded.raw}</dd>
            </div>
            <div className="row">
              <dt>Worked out <span className="tag code">code</span></dt>
              {decoded.candidates.length === 0 ? (
                <dd>Nothing. This stamp format is not in the decoder, so it does not guess.</dd>
              ) : (
                <dd>
                  It is a {KIND_LABEL[decoded.kind!]}{decoded.kindWords ? ` (label says "${decoded.kindWords}")` : ""}.
                  <ul>
                    {decoded.candidates.map((c) => (
                      <li key={c.iso}><strong>{sayDate(c.iso)}</strong>, reading it as {c.how}</li>
                    ))}
                    {decoded.notes.map((n) => <li key={n}>{n}</li>)}
                  </ul>
                </dd>
              )}
            </div>
            <div className="row">
              <dt>Chart <span className="tag">{chart.publisher}</span></dt>
              <dd>{row.label}: {row.text}.{verdict.keepThrough ? ` For this item that is ${sayDate(verdict.keepThrough)}.` : ""}</dd>
            </div>
          </dl>
          <p className="fixed">This is what the chart allows. It is not a safety test. Dents on the seam, rust, bulging or leaks: follow the lead's rules. This tool does not look at the package.</p>
        </section>
      )}

      {decoded && row && (
        <section>
          <h2>Possible recall</h2>
          <label htmlFor="brand">Brand</label>
          <input id="brand" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand on the label" />
          <label htmlFor="product">Product words</label>
          <input id="product" value={product} onChange={(e) => setProduct(e.target.value)} placeholder="peanut butter" />
          <div className="rowbtn">
            <button onClick={checkRecall} disabled={!brand.trim() || recall.state === "loading"}>
              {recall.state === "loading" ? "Asking FDA data" : "Check FDA recall data"}
            </button>
          </div>
          {recall.state === "error" && <p className="hint">{recall.message} Recall check not done. Ask the lead.</p>}
          {recall.state === "done" && recall.data.hits.length > 0 && (
            <div>
              <p className="warn">Possible match in FDA data. Ask the lead.</p>
              <p className="hint">{recall.data.total} report{recall.data.total === 1 ? "" : "s"} match these words. Newest shown first. FDA data last updated {sayDate(recall.data.feedDate)}, updated weekly.</p>
              {recall.data.hits.map((h) => (
                <div className="hit" key={h.recallNumber}>
                  <strong>{h.firm}</strong>, reported {sayDate(h.reportDate)}, status {h.status} ({h.recallNumber})<br />
                  {h.product}<br />
                  <em>{h.reason}</em>
                </div>
              ))}
            </div>
          )}
          {recall.state === "done" && recall.data.hits.length === 0 && (
            <p className="hint">No match for these words in FDA data, last updated {sayDate(recall.data.feedDate)} and updated weekly. This does not clear the item. A recall from this week may not be in the data yet.</p>
          )}
        </section>
      )}

      {verdict && (
        <div className="rowbtn">
          <button onClick={next}>Next item</button>
        </div>
      )}

      <section>
        <h2>For people with no phone</h2>
        <p style={{ margin: 0 }}>Two pages from the same chart: this week&apos;s oldest dates to keep, for the sort table, and a shelf sign in English and Spanish, so the family who takes the food home keeps it too.</p>
        <Link className="source" href={{ pathname: "/print", query: rowId ? { food: rowId } : {} }}>Print the table sheet and shelf sign</Link>
      </section>

      <section>
        <h2>Today</h2>
        <div className="tally">
          <span className="n">{tally}</span>
          <span>item{tally === 1 ? "" : "s"} kept today that {tally === 1 ? "was" : "were"} past the printed date.</span>
        </div>
        <p className="hint">Counted on this phone only. The shared pantry tally is not connected yet.</p>
      </section>

      <details className="fold">
        <summary>What the table above runs on, and its limits</summary>
        <ul>
          <li>The five items on the table are typed example stamps. They are not photos and never count in the tally.</li>
          <li>Each date is worked out in this browser by the decoder in lib/decode.ts. Each verdict comes from lib/verdict.ts and the chart file charts/arkansas-foodbank.json.</li>
          <li>Ink dots on tin are what was read. A pink sticker is what the code worked out.</li>
          <li>{PHOTO_READ_WHY[photoRead]} No photo has been read on this page.</li>
          <li>Chart: <a href={chart.url} target="_blank" rel="noopener noreferrer">{chart.publisher}, {chart.title}</a>. There is one chart file, so there is no chart switch.</li>
          <li>Recall lookups use openFDA food enforcement data, which is updated weekly. No match does not clear an item.</li>
          <li>Sounds are made in the browser and stay off until you turn the switch on.</li>
        </ul>
      </details>
    </main>
  );
}
