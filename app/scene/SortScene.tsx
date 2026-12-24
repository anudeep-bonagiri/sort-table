"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CALL_WORDS, Table, type Snap } from "./table.ts";
import { usePhotoRead, PHOTO_READ_LINE } from "../photo-read.ts";

export default function SortScene() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const grab = useRef<HTMLDivElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const table = useRef<Table | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [sound, setSound] = useState(false);
  const photoRead = usePhotoRead();

  useEffect(() => {
    const t = new Table(canvas.current!, root.current!, grab.current!, setSnap);
    table.current = t;
    return () => t.destroy();
  }, []);

  // Tell the table where the chart strip is, so the lead's marker can tap it.
  useLayoutEffect(() => {
    const w = work.current, s = strip.current;
    if (!w || !s || !snap?.showChart) return;
    table.current?.setTapTarget({ x: w.offsetLeft + s.offsetLeft + Math.min(s.offsetWidth * 0.3, 120), y: w.offsetTop + s.offsetTop + 14 });
  }, [snap?.showChart, snap?.index]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/^(INPUT|SELECT|TEXTAREA|SUMMARY|A)$/.test(el.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const r = root.current?.getBoundingClientRect();
      if (!r || r.bottom < window.innerHeight * 0.5) return;
      const t = table.current;
      if (e.key === "ArrowLeft") { t?.act("bin"); e.preventDefault(); }
      else if (e.key === "ArrowRight") { t?.act("keep"); e.preventDefault(); }
      else if (e.key === "ArrowUp" && snap?.done && snap.ask) { t?.act("lead"); e.preventDefault(); }
      // After a throw from the bin or keep button, focus is still on it: the same key moves on.
      else if ((e.key === "Enter" || e.key === " ") && (el.tagName !== "BUTTON" || el.classList.contains("throw")) && snap?.working) { t?.act("next"); e.preventDefault(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [snap?.done, snap?.ask, snap?.working]);

  const s = snap;
  const final = s?.final ?? null;
  const first = !s || s.index === 0;
  const act = (w: Parameters<Table["act"]>[0]) => table.current?.act(w);
  const quiet = !!s && (s.working || !!final);

  return (
    <section
      ref={root}
      className={`scene${quiet ? " quiet" : ""}${final ? " over" : ""}`}
      aria-label="The sort table, with five typed example stamps"
      onClick={() => s?.phase === "work" && act("skip")}
    >
      <canvas ref={canvas} aria-hidden="true" />

      <h1 className={first ? "" : "long"}>
        <span>{s && !first ? s.headline : "This can says 4193."}</span> <span>Keep it or bin it?</span>
      </h1>

      {first && <p className="what">Pantry volunteers bin good food over stamps like this. Sort five.</p>}

      <div className="top">
        <strong>Sort Table</strong>
        <button
          className="sound"
          role="switch"
          aria-checked={sound}
          onClick={(e) => { e.stopPropagation(); setSound(!sound); table.current?.setSound(!sound); }}
        >
          Sound: {sound ? "on" : "off"} <i aria-hidden="true" />
        </button>
      </div>

      {/* The barrel and the box are still places to tap. The two buttons under the can are the named way in. */}
      <div className="zone bin" onClick={() => act("bin")} aria-hidden="true" />
      <div className="zone keep" onClick={() => act("keep")} aria-hidden="true" />
      <div ref={grab} className={`grab${s?.canThrow || (s?.done && s.ask) ? " live" : ""}`} aria-hidden="true" />

      <div className="throws">
        <button className="throw" onClick={() => act("bin")} aria-disabled={!s?.canThrow} aria-label="Bin it (left arrow key)">
          <b aria-hidden="true">&larr;</b> Bin
        </button>
        <button className="throw" onClick={() => act("keep")} aria-disabled={!s?.canThrow} aria-label="Keep it (right arrow key)">
          Keep <b aria-hidden="true">&rarr;</b>
        </button>
      </div>

      <p className="hint">
        Or push the can left or right. Then see the food bank chart line that decides.
        <span className="keys"> Arrow keys work too.</span>
        <small>Typed example {Math.min((s?.index ?? 0) + 1, s?.total ?? 5)} of {s?.total ?? 5}</small>
      </p>

      <div ref={work} className={`work${s?.working ? " on" : ""}`}>
        <p className={`why${s?.showWhy ? " on" : ""}`}>
          {s?.showWhy && s.miss && <strong>{s.miss}</strong>}
          {s?.showWhy && s.note && <span>{s.note}</span>}
          {s?.showWhy && s.why}
        </p>
        <div ref={strip} className={`chart${s?.showChart ? " on" : ""}`}>
          <div>
            <a href={s?.chartUrl} target="_blank" rel="noopener noreferrer" tabIndex={s?.showChart ? 0 : -1} onClick={(e) => e.stopPropagation()}>
              {s?.chartName}
            </a>
            <p>{s?.rowLine}</p>
          </div>
          <button className="next" tabIndex={s?.working ? 0 : -1} onClick={(e) => { e.stopPropagation(); act("next"); }}>
            {s?.ask ? "Hand it to the lead" : s?.last ? "See your count" : "Next item"}
          </button>
        </div>
      </div>
      <p className="sr" aria-live="polite">{s?.showWhy ? s.said : ""}</p>

      {final && (
        <div className="final">
          <h2>
            <span>You binned <b>{final.binnedKept}</b> that the chart keeps.</span>
          </h2>
          <p>
            The chart says {CALL_WORDS.KEEP.toLowerCase()} for {final.keeps} of these five, toss for {final.tosses}, check or ask the lead for {final.others}. Typed examples, not in today&apos;s kept tally.
          </p>
          <div className="acts">
            <a className="go" href="#own">Type your own stamp</a>
            <button className="again" onClick={() => act("again")}>Sort them again</button>
          </div>
        </div>
      )}

      <div className="strip">
        <a className="go" href="#own">Type your own stamp</a>
        <span className="photo">{PHOTO_READ_LINE[photoRead]}</span>
      </div>
    </section>
  );
}
