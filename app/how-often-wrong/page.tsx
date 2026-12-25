import type { Metadata } from "next";
import Link from "next/link";
import codes from "../../measure/results.json" with { type: "json" };
import photos from "../../measure/real-photos.json" with { type: "json" };

import versus from "../../measure/versus.json" with { type: "json" };

export const metadata: Metadata = {
  title: "How often is Sort Table wrong?",
  description: "The date decoder on 136 published maker codes, and the photo read on 20 real package photos.",
};

const all = codes.totals.all, kept = codes.totals.heldOut;
const gemini = versus["gemini-3.6-flash"].all, haiku = versus["claude-haiku-5-5"].all;
const rightOf = (t: typeof gemini) => t.right + t["right, with more than one date"] + t["right by the digits, source is a day off"];
const dated = (t: typeof all) => t.codes - t["to the lead"];
const now = codes.totals.asToday, oneDigit = codes.rows.filter((r) => /^\d{4}$/.test(r.stamp) && r.dates.length > 0).length;
const SHORT: Record<string, string> = {
  right: "right",
  "right by the digits, source is a day off": "right, the source is a day off",
  "right, with more than one date": "right, shown with other dates",
  "to the lead": "to the lead",
  wrong: "wrong",
};

export default function HowOftenWrong() {
  return (
    <main className="own proof">
      <header>
        <h1 className="title">How often is it wrong?</h1>
        <Link href="/">Back to the table</Link>
      </header>

      <section>
        <h2>{all.codes} date codes from {all.makers} makers</h2>
        <p>Each was published with its meaning, mostly in FDA recall notices.</p>
        <ul className="score">
          <li><b>{all.right}</b> right, one date</li>
          <li><b>{all["right, with more than one date"]}</b> right, shown with other dates</li>
          <li><b>{all["right by the digits, source is a day off"]}</b> right, the source is a day off</li>
          <li><b>{all["to the lead"]}</b> to the lead</li>
          <li><b>{all.wrong}</b> wrong</li>
        </ul>
        <p><strong>Asked the same codes, Gemini Flash gave {gemini.wrong} wrong dates and Claude Haiku gave {haiku.wrong}.</strong> They also got more right ({rightOf(gemini)} and {rightOf(haiku)}, ours {rightOf(versus.ours.all)}), because they send fewer to a person.</p>
        <p>Each code was read as of the day its source was published. That matters: {oneDigit} of them have one digit for the year, and that digit comes round every ten years.</p>
        <details>
          <summary>The {kept.codes} codes kept back</summary>
          <p>They were not used to improve the decoder. It gave a date for {dated(kept)} of them: {kept.right} right with one date, {kept["right, with more than one date"]} right with others beside it, {kept["right by the digits, source is a day off"]} where the source is a day off, and {kept.wrong} wrong. The person who built it had seen these codes, so this was not a blind test.</p>
        </details>
        <details>
          <summary>The two it got wrong</summary>
          <p>Bush Brothers has printed month, day, year as 4 digits, so <span className="mono">2061</span> meant February 6, 2001. That comes from a list from about 2001 and may be out of date. Napoleon printed year, month, day. The decoder reads 4 digits as a day of the year. When one of those brands would change a keep, the page asks about the brand first.</p>
        </details>
        <details>
          <summary>People get these wrong too</summary>
          <p>In {all["right by the digits, source is a day off"]} of the {all.codes}, the source turned its own day number into a date that is one day off. One of them is a canning company&apos;s own guide.</p>
        </details>
        <details>
          <summary>Every code and what it got</summary>
          <table>
            <thead><tr><th>Printed</th><th>Means</th><th>Decoder</th></tr></thead>
            <tbody>
              {codes.rows.map((r) => (
                <tr key={r.maker + r.stamp}>
                  <td><b>{r.stamp}</b><small><a href={r.url} target="_blank" rel="noopener noreferrer">{r.maker}</a></small></td>
                  <td>{r.truth}</td>
                  <td>{SHORT[r.result]}{r.dates.length > 0 && <small>{r.dates.join(" or ")}</small>}{r.today.answer === "asks first" && <small>today: asks first</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2>The same codes, found today</h2>
        <p>If every one of them turned up today on canned corn, which the chart keeps for 3 years:</p>
        <ul className="score">
          <li><b>{now.KEEP.codes}</b> keep, {now.KEEP.tooOld === 0 ? "none" : now.KEEP.tooOld} too old</li>
          <li><b>{now["asks first"].codes}</b> ask you to look first, {now["asks first"].tooOld} too old</li>
        </ul>
        <p>An earlier version of Sort Table said keep for all {now["asks first"].tooOld} of those old ones.</p>
      </section>

      <section>
        <h2>{photos.totals.pictures} photos of real packages</h2>
        <p>Taken by strangers, from Wikimedia Commons. Two AI models read each one, then code worked out the date.</p>
        <ul className="score">
          <li><b>{photos.totals.right}</b> right, one date</li>
          <li><b>{photos.totals["right, with more than one date"]}</b> right, shown with other dates</li>
          <li><b>{photos.totals["to the lead"]}</b> to the lead</li>
          <li><b>{photos.totals.wrong}</b> wrong</li>
        </ul>
        <p>This is a small test. Most are from outside the US, and none shows a day-of-year code like <span className="mono">4193</span>.</p>
        <details>
          <summary>Why {photos.totals["to the lead"]} went to the lead</summary>
          <p>Each model copied the printed date correctly on {photos.totals["first look copied the date"]} of {photos.totals.pictures}. For {photos.totals["a perfect copy would also go to the lead"]} photos even a perfect copy goes to the lead, because the pack shows two dates with no words, or a format the decoder does not take.</p>
          <p>The AI also picks the food line. That was not tested, so the page makes you confirm it.</p>
        </details>
        <details>
          <summary>Every photo and what it got</summary>
          <table>
            <thead><tr><th>Printed</th><th>The two looks</th><th>Result</th></tr></thead>
            <tbody>
              {photos.rows.map((r) => (
                <tr key={r.file}>
                  <td><b>{r.printed}</b><small><a href={r.page} target="_blank" rel="noopener noreferrer">{r.how}</a>, {r.license}</small></td>
                  <td>{r.looks[0]}<small>{r.looks[1]}</small></td>
                  <td>{r.result}{r.datesOnScreen.length > 0 && <small>{r.datesOnScreen.join(" or ")}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
    </main>
  );
}
