"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CHARTS } from "../lib/charts.ts";
import { compare, type Read } from "../lib/compare.ts";
import { decodeStamp, sayDate } from "../lib/decode.ts";
import { decide, type Facts } from "../lib/decide.ts";
import { pickStamp } from "../lib/stamp.ts";
import { CALL_WORDS } from "./words.ts";

export interface Run {
  id: string;
  tab: string;
  src: string; // under public/. The deploy step adds the path in front of src={`/
  alt: string;
  looks: string[]; // the two saved replies, word for word, printed lines joined by " / "
  food: string; // the chart line used
  foodBy: "ai" | "hand"; // who picked it. The test on real photos did not save the AI's pick
  note?: string;
  credit?: { by: string; license: string; licenseUrl: string; page: string };
}

const DAY = "2026-12-24"; // the day the replies were recorded, and the day the verdict is worked out for
const BEATS = [900, 1900, 2900, 3600]; // first look, second look, the comparison, the question or the answer

export default function RecordedRun({ runs, models, tested }: { runs: Run[]; models: string[]; tested: string }) {
  const [at, setAt] = useState(0);
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [yes, setYes] = useState(false);
  const [look, setLook] = useState<Facts["look"]>(null);
  const card = useRef<HTMLDivElement>(null);

  // It starts when it comes into view, so one press from the first screen is enough.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(card.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!started) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setStep(BEATS.length);
    const timers = BEATS.map((ms, i) => setTimeout(() => setStep(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [started, at]);

  function pick(i: number) {
    setAt(i);
    setStep(0);
    setStarted(true);
    setYes(false);
    setLook(null);
  }

  const run = runs[at], chart = CHARTS[0], row = chart.rows.find((r) => r.id === run.food)!;
  // The replies are saved. Everything from here on is the app's own code, run now in this browser.
  const [a, b] = run.looks.map((l): Read => { const lines = l.split(" / "); return { lines, stamp: pickStamp(lines, DAY), food: "", row: null }; });
  const both = compare(a, b, DAY);
  const decoded = both.stamp ? decodeStamp(both.stamp, DAY) : null;
  const verdict = decoded && yes ? decide(decoded, row, chart, DAY, { look, recall: { state: "not done" } }) : null;

  return (
    <div id="run" className="own run">
      <header>
        <h2 className="title">See it read a photo</h2>
        <span className="today">Recorded run, Dec 24</span>
      </header>

      <section ref={card}>
        <div className="chips">
          {runs.map((r, i) => <button key={r.id} className="chip" aria-pressed={i === at} onClick={() => pick(i)}>{r.tab}</button>)}
        </div>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/${run.src}`} alt={run.alt} />
          <figcaption aria-live="polite">
            <p>First model <small>{models[0]}</small>{step < 1 ? <em>reading</em> : <b className="mono">{a.lines.map((l) => <span key={l}>{l}</span>)}</b>}</p>
            {step >= 1 && <p>Second model <small>{models[1]}</small>{step < 2 ? <em>reading</em> : <b className="mono">{b.lines.map((l) => <span key={l}>{l}</span>)}</b>}</p>}
          </figcaption>
        </figure>
        {step >= 3 && (
          <p className="match"><strong>{both.agreed ? "The dates match." : "They do not match."}</strong> {run.note}</p>
        )}
      </section>

      {step >= 4 && !both.agreed && (
        <section className="verdict ASK">
          <p className="call">{CALL_WORDS.ASK}</p>
          <p className="why" style={{ margin: 0 }}>The two models saw different stamps, so nobody is told to keep it.</p>
        </section>
      )}
      {step >= 4 && both.agreed && !yes && (
        <section className="verdict">
          <p className="ask">Does it say {both.stamp}{run.foodBy === "ai" ? `, and is it ${row.label.toLowerCase()}` : ""}?</p>
          <p className="why">{run.foodBy === "ai" ? "The AI read the stamp and picked the food. You are the check." : `The AI read the stamp. You are the check. The food was set by hand here: ${row.label.toLowerCase()}.`}</p>
          <div className="rowbtn">
            <button onClick={() => setYes(true)}>Yes, it does</button>
            <a className="light" href="#own">No, I would type it</a>
          </div>
        </section>
      )}
      {verdict?.first === "look" && (
        <section className="verdict">
          <p className="ask">{verdict.question}</p>
          <p className="why">{verdict.older} The stamp cannot tell them apart.</p>
          <div className="rowbtn">
            <button onClick={() => setLook("yes")}>Yes, or not sure</button>
            <button onClick={() => setLook("no")}>No</button>
          </div>
        </section>
      )}
      {verdict?.call && (
        <section className={`verdict ${verdict.call}`}>
          <p className="call">{CALL_WORDS[verdict.call]}</p>
          {verdict.caveat && <p className="caveat">{verdict.caveat}</p>}
          <p className="why">{verdict.why}</p>
          <p className="fixed">Worked out by code for {sayDate(DAY)}, from the {chart.name}: {row.label}, {row.text}.</p>
        </section>
      )}

      <p className="tested"><Link href="/how-often-wrong">{tested}</Link></p>
      <p className="credit">
        {run.credit
          ? <>Photo: <a href={run.credit.page} target="_blank" rel="noopener noreferrer">{run.credit.by}</a>, <a href={run.credit.licenseUrl} target="_blank" rel="noopener noreferrer">{run.credit.license}</a>, cropped here. The models saw the whole photo. </>
          : <>A drawing, not a photo of a real can. </>}
        The readings are saved, word for word. The rest runs now.
      </p>
    </div>
  );
}
