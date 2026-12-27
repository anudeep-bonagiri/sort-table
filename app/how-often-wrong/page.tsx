import type { Metadata } from "next";
import Link from "next/link";
import codes from "../../measure/results.json" with { type: "json" };
import photos from "../../measure/real-photos.json" with { type: "json" };

import notices from "../../measure/notice-photos-results.json" with { type: "json" };
import first from "../../measure/versus-fresh.json" with { type: "json" };
import second from "../../measure/versus-second.json" with { type: "json" };
import versus from "../../measure/versus.json" with { type: "json" };

export const metadata: Metadata = {
  title: "How often is Sort Table wrong?",
  description: "The date decoder on 136 published maker codes, and the photo read on 20 real package photos.",
};

const all = codes.totals.all, kept = codes.totals.heldOut;
const gemini = versus["gemini-3.6-flash"].all, haiku = versus["claude-haiku-5-5"].all;
const rightOf = (t: Omit<typeof gemini, "codes">) => t.right + t["right, with more than one date"] + t["right by the digits, source is a day off"];
// The 267 codes of December 26 came in two sets. Added up here, for the rules that are live.
type Count = typeof gemini;
const add = (a: Count, b: Count) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k as keyof Count] + b[k as keyof Count]])) as Count;
const RACE = ([["Sort Table", "before"], ["Gemini Flash", "gemini-3.6-flash"], ["Claude Haiku", "claude-haiku-5-5"]] as const).map(([name, k]) => ({ name, all: add(first[k].all, second[k].all), says: add(first[k].says, second[k].says) }));
const tried = add(first.tried.all, second.tried.all), fresh = [...first.rows, ...second.rows];
const no = (n: number) => (n === 0 ? "none" : String(n));
const shots = notices.totals.ours.all, dayShots = notices.totals.ours.dayCode, shotsBefore = notices.totals.before.all;
const alone = ([["Sort Table", notices.totals.ours.all], ["Gemini 2.5 Flash alone", notices.totals["gemini-2.5-flash"].all], ["Gemini 3.6 Flash alone", notices.totals["gemini-3.6-flash"].all]] as const);
const dated = (t: typeof all) => t.codes - t["to the lead"];
const now = codes.totals.asToday, oneDigit = codes.rows.filter((r) => /^\d{4}$/.test(r.stamp) && r.dates.length > 0).length;
const SHORT: Record<string, string> = {
  right: "right",
  "right by the digits, source is a day off": "right, the source is a day off",
  "right, with more than one date": "right, shown with other dates",
  "to the lead": "to the lead",
  "asks a person": "to the lead",
  wrong: "wrong",
};

function Race({ rows }: { rows: { name: string; r: Omit<Count, "codes"> }[] }) {
  return (
    <table className="race">
      <thead><tr><td></td><th>Right date</th><th>To a person</th><th>Wrong date</th></tr></thead>
      <tbody>{rows.map(({ name, r }) => <tr key={name}><th scope="row">{name}</th><td>{rightOf(r)}</td><td>{r["asks a person"]}</td><td>{r.wrong}</td></tr>)}</tbody>
    </table>
  );
}

export default function HowOftenWrong() {
  return (
    <main className="own proof">
      <header>
        <h1 className="title">How often is it wrong?</h1>
        <Link href="/">Back to the table</Link>
      </header>

      <section>
        <h2>{shots.photos} photos of US packs</h2>
        <p>From FDA recall notices. The photo shows the stamp, and the notice says the true date in words.</p>
        <Race rows={alone.map(([name, r]) => ({ name, r }))} />
        <p>The code of December 24 sent {shotsBefore["asks a person"]} of these to a person, from the same readings. Now it finds a plain date among lot numbers and clock times, so {shots["asks a person"]} go.</p>
        <p>{dayShots.photos} of the packs show a day-of-year code beside the plain date. A photo of a code on its own, like <span className="mono">4193</span>, is not in this test.</p>
        <details>
          <summary>Every photo and what it got</summary>
          <table>
            <thead><tr><th>Printed</th><th>True date</th><th>Result</th></tr></thead>
            <tbody>
              {notices.rows.map((r) => (
                <tr key={r.file}>
                  <td><b>{r.stamp}</b><small><a href={r.page} target="_blank" rel="noopener noreferrer">{r.maker}, {r.what}</a></small></td>
                  <td>{r.truth}</td>
                  <td>{SHORT[r.ours.result]}{r.ours.dates.length > 0 && <small>{r.ours.dates.join(" or ")}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2>{fresh.length} new codes, against two chatbots</h2>
        <p>From companies Sort Table had never met, collected on December 26 and read with the rules of December 24. Same question to each chatbot, one try each.</p>
        <Race rows={RACE.map((r) => ({ name: r.name, r: r.all }))} />
        <p><strong>On the {RACE[0].says.codes} where the source says what the code means, Sort Table gave {no(RACE[0].says.wrong)} wrong. Gemini gave {RACE[1].says.wrong} and Claude {RACE[2].says.wrong}.</strong> Many of the others are lot numbers with no date in them.</p>
        <details>
          <summary>Two tries at sending fewer to a person</summary>
          <p>Rules for codes with letters and batches around them sent {tried["asks a person"]} to a person, not {RACE[0].all["asks a person"]}. They also gave {tried.wrong} wrong dates, not {RACE[0].all.wrong}. That missed the mark set before each test, so they are not in use.</p>
        </details>
        <details>
          <summary>Every new code and what it got</summary>
          <table>
            <thead><tr><th>Printed</th><th>Means</th><th>Decoder</th></tr></thead>
            <tbody>
              {fresh.map((r) => (
                <tr key={r.maker + r.stamp}>
                  <td><b>{r.stamp}</b><small><a href={r.url} target="_blank" rel="noopener noreferrer">{r.maker}</a></small></td>
                  <td>{r.truth}{r.group === "lot number" && <small>not in the number</small>}</td>
                  <td>{SHORT[r.before.result]}{r.before.dates.length > 0 && <small>{r.before.dates.join(" or ")}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2>{all.codes} date codes from {all.makers} makers</h2>
        <p>The first test, December 24. Each was published with its meaning, mostly in FDA recall notices.</p>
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
        <p>This was the first photo test, December 24. Most are from outside the US, and none shows a day-of-year code like <span className="mono">4193</span>.</p>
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
