"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CHARTS } from "../lib/charts.ts";
import { decodeStamp, iso, sayDate, KIND_LABEL } from "../lib/decode.ts";
import { decide, type Facts, type Recall } from "../lib/decide.ts";
import { otherDates } from "../lib/orders.ts";
import { recallKey, type RecallResult } from "../lib/recall.ts";
import type { DoubleRead, Read } from "../lib/reader.ts";
import { readPhoto, usePhotoOn } from "./photo-read.ts";

const CALL_WORDS = { KEEP: "KEEP", CHECK: "CHECK", TOSS: "TOSS", ASK: "ASK THE LEAD" } as const;

// Typed examples so the screen can be tried without an item in hand. They are not photos and never count in the tally.
const EXAMPLES = [
  { stamp: "4193", row: "can-low-acid" },
  { stamp: "BEST BY 12/22/2026", row: "dry-staples" },
  { stamp: "USE BY 11/30/2026", row: "yogurt" },
  { stamp: "1234", row: "can-low-acid" },
  { stamp: "A70319R 23:16", row: "boxed" },
];

// Two drawings for people with no can in hand. The page calls them drawings wherever they show.
const DRAWN = [
  { file: "drawn-can.jpg", label: "A drawn can" },
  { file: "drawn-can-glare.jpg", label: "One with glare" },
];

type Photo = { state: "reading"; url: string } | { state: "done"; url: string; read: DoubleRead } | { state: "error"; url: string | null; message: string };
const saw = (r: Read) => (r.lines.length ? r.lines.join(" ") : "could not read it");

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
  const photoOn = usePhotoOn();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const turn = useRef(0); // only the newest photo may change the page
  const [tally, setTally] = useState(0);
  const [brand, setBrand] = useState("");
  const [product, setProduct] = useState("");
  const [asked, setAsked] = useState<{ key: string; state: "loading" } | { key: string; state: "done"; data: RecallResult } | { key: string; state: "error"; message: string } | null>(null);
  const [look, setLook] = useState<{ key: string; answer: Facts["look"] } | null>(null); // the answer to "is it rusty, faded or old"
  const [sure, setSure] = useState(false); // someone confirmed what the AI read off the photo

  const tallyKey = today ? `sort-table-tally-${today}` : null;
  useEffect(() => {
    // The page can stay open overnight, so the date is read again whenever it comes back into view and once a minute.
    const tick = () => setToday(localToday());
    tick();
    const timer = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    // A link can carry an example: /?stamp=4193&food=can-low-acid. It is treated as an example and never counts.
    const q = new URLSearchParams(window.location.search);
    if (q.get("stamp")) {
      setStamp(q.get("stamp")!);
      setRowId(q.get("food") ?? "");
      setIsExample(true);
    }
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  useEffect(() => {
    if (tallyKey) setTally(Number(localStorage.getItem(tallyKey) ?? 0));
  }, [tallyKey]);

  const chart = CHARTS.find((c) => c.id === chartId)!;
  const row = chart.rows.find((r) => r.id === rowId) ?? null;
  const sections = useMemo(() => [...new Set(chart.rows.map((r) => r.section))], [chart]);
  const decoded = today && stamp.trim() ? decodeStamp(stamp, today) : null;
  // Answers are tied to what they were given for. Change the stamp or the brand and they stop counting.
  const thisItem = recallKey(stamp, rowId);
  const thisBrand = recallKey(brand, product, stamp, row?.recallFirst ? "baby" : "");
  const recall = asked?.key === thisBrand ? asked : null;
  const known: Recall =
    recall?.state === "error" ? { state: "failed" }
    : recall?.state !== "done" ? { state: "not done" }
    : recall.data.hits.length ? { state: "match", total: recall.data.total, firm: recall.data.hits[0].firm, reported: recall.data.hits[0].reportDate, status: recall.data.hits[0].status, reason: recall.data.hits[0].reason }
    : { state: "none", feedDate: recall.data.feedDate, open: recall.data.open };
  const read = photo?.state === "done" && photo.read.agreed && !sure; // read off a photo and not confirmed yet
  const verdict = today && decoded && row && !read ? decide(decoded, row, chart, today, { look: look?.key === thisItem ? look.answer : null, recall: known }) : null;
  const looking = photo !== null && photo.state !== "error"; // a photo is on screen, so typing steps aside
  // The question comes up where the last button was. A double tap must not answer it, and "not sure" sits first.
  const shown = useRef(0);
  const asking = verdict?.first === "look" ? thisItem : null;
  useEffect(() => { shown.current = Date.now(); }, [asking]);
  const figure = useRef<HTMLElement>(null);
  const sticker = useRef<HTMLElement>(null);
  useEffect(() => {
    // A recall found further down the page changes the answer above it.
    if (known.state === "match") sticker.current?.scrollIntoView({ block: "start" });
  }, [known.state]);
  useEffect(() => {
    // The picture at the top, the answer right under it.
    if (photo?.state === "done") figure.current?.scrollIntoView({ block: "start" });
  }, [photo]);

  /** A new stamp is a new item. Every answer given for the last one is dropped, even if the same code is typed again. */
  function startOver() {
    turn.current++;
    setPhoto(null);
    setAsked(null);
    setLook(null);
    setSure(false);
  }

  async function takePhoto(file: Blob, drawn = false) {
    if (!today) return;
    startOver();
    const mine = turn.current;
    const url = URL.createObjectURL(file);
    setPhoto({ state: "reading", url });
    setStamp("");
    setRowId("");
    setIsExample(drawn);
    try {
      const read = await readPhoto(file, chartId, today);
      if (mine !== turn.current) return;
      setPhoto({ state: "done", url, read });
      if (read.agreed) {
        setStamp(read.stamp!);
        setRowId(read.row ?? "");
      }
    } catch (e) {
      if (mine === turn.current) setPhoto({ state: "error", url: null, message: e instanceof Error ? e.message : "The photo was not read." });
    }
  }

  async function takeDrawing(file: string) {
    const res = await fetch("/drawn/".concat(file)).catch(() => null);
    if (res?.ok) void takePhoto(await res.blob(), true);
  }

  function next() {
    if (verdict?.pastPrintedKept && !isExample && tallyKey) {
      localStorage.setItem(tallyKey, String(tally + 1));
      setTally(tally + 1);
    }
    startOver();
    setStamp("");
    setRowId("");
    setIsExample(false);
    setBrand("");
    setProduct("");
  }

  async function checkRecall() {
    const key = thisBrand;
    setAsked({ key, state: "loading" });
    try {
      const res = await fetch(`/api/recall?brand=${encodeURIComponent(brand)}&product=${encodeURIComponent(product)}${row?.recallFirst ? "&baby=1" : ""}`);
      const body = await res.json();
      setAsked(res.ok ? { key, state: "done", data: body } : { key, state: "error", message: body.error });
    } catch {
      setAsked({ key, state: "error", message: "FDA data could not be reached from this phone." });
    }
  }

  return (
    <main id="own" className="own" tabIndex={-1}>
      <header>
        <h2 className="title">Your own stamp</h2>
        <span className="today">{today ? `Today: ${sayDate(today)}` : ""}</span>
      </header>

      <section>
        <h2>The item</h2>
        {photoOn && (
          <div className="photo">
            <label className="shoot">
              <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void takePhoto(f); }} />
              {looking ? "Take another photo" : "Take a photo of the stamp"}
            </label>
            {!looking && <p className="hint">Get close, so the stamp fills the picture. No can in hand? Try a drawing.</p>}
            <div className="chips">
              {DRAWN.map((d) => <button key={d.file} className="chip" data-sample onClick={() => void takeDrawing(d.file)}>{d.label}</button>)}
            </div>
            {photo?.state === "error" && <p className="warn" role="alert">{photo.message}</p>}
            {photo && photo.state !== "error" && (
              <figure ref={figure} aria-busy={photo.state === "reading"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={isExample ? "The drawn can" : "Your photo"} />
                <figcaption aria-live="polite">
                  {photo.state === "reading" ? <p>Two AI models are reading it.</p> : (
                    <>
                      <p>First look <b className="mono">{saw(photo.read.reads[0])}</b></p>
                      <p>Second look <b className="mono">{saw(photo.read.reads[1])}</b></p>
                      {photo.read.agreed && <p><strong>The date matches.</strong></p>}
                    </>
                  )}
                </figcaption>
              </figure>
            )}
          </div>
        )}
        {!looking && <>
          <label htmlFor="stamp">{photoOn ? "Or type the stamp as printed" : "Type the stamp exactly as printed"}</label>
          <input id="stamp" className="stamp" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="4193" value={stamp}
            onChange={(e) => { startOver(); setStamp(e.target.value); setIsExample(false); }} />
        </>}
        {(!looking || decoded) && <>
          <label htmlFor="food">Food type (chart line)</label>
          <select id="food" value={rowId} onChange={(e) => { setLook(null); setRowId(e.target.value); }}>
            <option value="">Pick the food type</option>
            {sections.map((s) => (
              <optgroup key={s} label={s}>
                {chart.rows.filter((r) => r.section === s).map((r) => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </>}
        {!looking && <>
          {row?.examples && <p className="hint">Examples: {row.examples}</p>}
          <p className="hint" style={{ marginTop: "0.9rem" }}>No item in hand? Try a typed example. These are not photos and do not count in the tally.</p>
          <div className="chips">
            {EXAMPLES.map((ex) => (
              <button key={ex.stamp} className="chip" onClick={() => { startOver(); setStamp(ex.stamp); setRowId(ex.row); setIsExample(true); }}>{ex.stamp}</button>
            ))}
          </div>
        </>}
        {looking && <button className="plain" onClick={() => startOver()}>Type it instead</button>}
      </section>

      {photo?.state === "done" && !photo.read.agreed && !decoded && (
        <section className="verdict ASK" aria-live="polite">
          <p className="call">{CALL_WORDS.ASK}</p>
          <p className="why" style={{ margin: 0 }}>{photo.read.reads.some((r) => saw(r).includes("?")) ? "Part of the stamp is hidden." : photo.read.reads.some((r) => !r.lines.length) ? "The stamp could not be read." : "The two looks saw different dates."} Try a closer photo, or hand it to the lead.</p>
        </section>
      )}

      {decoded && !row && (
        <section><p className="why" style={{ margin: 0 }}>Pick the food type to get a verdict.</p></section>
      )}

      {read && decoded && row && (
        <section className="verdict" aria-live="polite">
          <p className="ask">Does it say {decoded.raw}, and is it {row.label.toLowerCase()}?</p>
          <p className="why">The AI read the stamp and picked the food. The food decides the limit: {row.text.toLowerCase()}.</p>
          <div className="rowbtn">
            <button onClick={() => setSure(true)}>Yes, both are right</button>
            <button className="light" onClick={() => { startOver(); setRowId(""); }}>No, let me type it</button>
          </div>
        </section>
      )}

      {verdict?.first === "look" && (
        <section className="verdict" aria-live="polite">
          <p className="ask">{verdict.question}</p>
          {verdict.older
            ? <p className="why">{verdict.older} The stamp cannot tell them apart.</p>
            : <ul className="open">{known.state === "none" && known.open.map((o) => <li key={o}>{o}</li>)}</ul>}
          <div className="rowbtn">
            <button onClick={() => setLook({ key: thisItem, answer: "yes" })}>Yes, or not sure</button>
            <button onClick={() => { if (Date.now() - shown.current > 600) setLook({ key: thisItem, answer: "no" }); }}>No</button>
          </div>
        </section>
      )}

      {verdict?.first === "recall" && (
        <section className="verdict" aria-live="polite">
          <p className="ask">Check the brand for recalls first.</p>
          <p className="why" style={{ margin: 0 }}>{verdict.why} Baby food and formula get no answer until the recall check below is done. That is our own rule.</p>
        </section>
      )}

      {decoded && row && verdict?.call && (
        <section ref={sticker} className={`verdict ${verdict.call}`} aria-live="polite">
          <p className="call">{CALL_WORDS[verdict.call]}</p>
          {verdict.caveat && <p className="caveat">{verdict.caveat}</p>}
          <p className="why">{verdict.why}</p>
          {verdict.recallNote && <p className="why">{verdict.recallNote}</p>}
          <dl>
            <div className="row">
              <dt>Read <span className="tag">{photo?.state === "done" ? (isExample ? "AI, from a drawing" : "AI, from your photo") : isExample ? "typed example" : "typed by you"}</span></dt>
              <dd className="mono">{decoded.raw}</dd>
            </div>
            <div className="row">
              <dt>Worked out <span className="tag code">code</span></dt>
              {decoded.candidates.length === 0 ? (
                <dd>Nothing. This stamp format is not in the decoder.</dd>
              ) : (
                <dd>
                  It is a {KIND_LABEL[decoded.kind!]}{decoded.kindWords ? ` (label says "${decoded.kindWords}")` : ""}.
                  <ul>
                    {decoded.candidates.map((c) => (
                      <li key={c.iso}><strong>{sayDate(c.iso)}</strong>, reading it as {c.how}</li>
                    ))}
                    {decoded.notes.map((n) => <li key={n}>{n}</li>)}
                    {decoded.digits && today && otherDates(decoded.digits, today).filter((o) => !decoded.candidates.some((c) => c.iso === o.iso)).map((o) => <li key={o.brand}>{o.note}</li>)}
                  </ul>
                </dd>
              )}
            </div>
            <div className="row">
              <dt>Chart <span className="tag">{chart.publisher}</span></dt>
              <dd>{row.label}: {row.text}.{verdict.keepThrough ? ` For this item that is ${sayDate(verdict.keepThrough)}.` : ""}{verdict.rule === "ours" ? " The answer above comes from our own rule, not from the chart." : ""}</dd>
            </div>
          </dl>
          <p className="fixed">This is what the chart allows. It is not a safety test. Dents on the seam, rust, bulging or leaks: follow the lead's rules. This tool does not look at the package.</p>
        </section>
      )}

      {decoded && row && !read && (
        <section>
          <h2>Possible recall</h2>
          <label htmlFor="brand">Brand</label>
          <input id="brand" value={brand} onChange={(e) => { setAsked(null); setLook(null); setBrand(e.target.value); }} placeholder="Brand on the label" />
          <label htmlFor="product">Product words, if you like</label>
          <input id="product" value={product} onChange={(e) => { setAsked(null); setLook(null); setProduct(e.target.value); }} placeholder="peanut butter" />
          <div className="rowbtn">
            <button onClick={checkRecall} disabled={!brand.trim() || recall?.state === "loading"}>
              {recall?.state === "loading" ? "Asking FDA data" : "Check FDA recall data"}
            </button>
          </div>
          {recall?.state === "error" && <p className="hint">{recall.message} Recall check not done. Ask the lead.</p>}
          {recall?.state === "done" && recall.data.hits.length > 0 && (
            <div>
              <p className="warn">Possible match in FDA data. Ask the lead.</p>
              <p className="hint">{recall.data.total} report{recall.data.total === 1 ? "" : "s"} for this brand. Recalls still going on are shown first. FDA data last updated {sayDate(recall.data.feedDate)}, updated weekly.</p>
              {recall.data.hits.map((h) => (
                <div className="hit" key={h.recallNumber}>
                  <strong>{h.firm}</strong>, reported {sayDate(h.reportDate)}, status {h.status} ({h.recallNumber})<br />
                  {h.product}<br />
                  <em>{h.reason}</em>
                </div>
              ))}
            </div>
          )}
          {recall?.state === "done" && recall.data.hits.length === 0 && (
            <p className="hint">No match for this brand in FDA data, last updated {sayDate(recall.data.feedDate)} and updated weekly. Check the spelling. This does not clear the item. A recall from this week may not be in the data yet.</p>
          )}
        </section>
      )}

      {verdict && (
        <div className="rowbtn">
          <button onClick={next}>Next item</button>
        </div>
      )}

      <section>
        <h2>Chart in use</h2>
        {CHARTS.length > 1 ? (
          <select aria-label="Shelf-life chart" value={chartId} onChange={(e) => setChartId(e.target.value)}>
            {CHARTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        ) : <p style={{ margin: 0 }}><strong>{chart.name}</strong></p>}
        <p className="hint">Copied line by line from the published chart.</p>
        <a className="source" href={chart.url} target="_blank" rel="noopener noreferrer">{chart.publisher}: {chart.title}</a>
      </section>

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
        <p className="hint">Counted on this phone.</p>
      </section>

      <section>
        <h2>How often is it wrong?</h2>
        <p style={{ margin: 0 }}>The date decoder was run on 136 real maker codes, most of them from FDA recall notices.</p>
        <Link className="source" href="/how-often-wrong">See every code and what it got</Link>
      </section>

      <details className="fold">
        <summary>What the table above runs on, and its limits</summary>
        <ul>
          {photoOn && <li>A photo goes to two Gemini models, which copy the stamp and pick a chart line. If the two dates do not match, the item goes to the lead. If they do, you confirm the stamp and the food before any answer.</li>}
          <li>The five items on the table are typed example stamps. They are not photos and never count in the tally.</li>
          <li>Each date is worked out in this browser by the decoder in lib/decode.ts. Each verdict comes from lib/verdict.ts and the chart file charts/arkansas-foodbank.json.</li>
          <li>A plain lot number can look like a date code, and a maker can order the digits in a way this tool has not met. If a pack looks wrong for its date, ask the lead.</li>
          <li>Ink dots on tin are what was read. A pink sticker is what the code worked out.</li>
          <li>Chart: <a href={chart.url} target="_blank" rel="noopener noreferrer">{chart.publisher}, {chart.title}</a>.</li>
          <li>Recall lookups use openFDA food enforcement data, which is updated weekly. No match does not clear an item.</li>
          <li>Sounds are made in the browser and stay off until you turn the switch on.</li>
        </ul>
      </details>
    </main>
  );
}
