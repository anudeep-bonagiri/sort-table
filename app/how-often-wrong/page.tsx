import type { Metadata } from "next";
import Link from "next/link";
import codes from "../../measure/results.json" with { type: "json" };
import photos from "../../measure/real-photos.json" with { type: "json" };

export const metadata: Metadata = {
  title: "How often is Sort Table wrong?",
  description: "The date decoder on 136 published maker codes, and the photo read on 20 real package photos.",
};

const all = codes.totals.all, kept = codes.totals.heldOut;
const dated = (t: typeof all) => t.codes - t["to the lead"];
const twoDates = photos.rows.filter((r) => r.datesOnScreen.length > 1).length;
const SHORT: Record<string, string> = {
  right: "right",
  "right by the digits, source is a day off": "right, the source is a day off",
  "right, with another possible date": "right, shown with another date",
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
          <li><b>{all.codes - all["to the lead"] - all.wrong}</b> right</li>
          <li><b>{all["to the lead"]}</b> to the lead</li>
          <li><b>{all.wrong}</b> wrong</li>
        </ul>
        <p>{kept.codes} of them were kept back while the decoder was improved. It gave a date for {dated(kept)} of those and got {kept.wrong === 0 ? "none" : kept.wrong} wrong.</p>
        <details>
          <summary>The two it got wrong</summary>
          <p>Bush Brothers has printed month, day, year as 4 digits, so <span className="mono">2061</span> meant February 6, 2001. Napoleon printed year, month, day. The decoder reads 4 digits as a day of the year. The screen now warns about the Bush Brothers order.</p>
        </details>
        <details>
          <summary>People get these wrong too</summary>
          <p>In {all["right by the digits, source is a day off"]} of the {all.codes}, the source turned its own day number into a date that is one day off. One of them is a canning company&apos;s own guide.</p>
          <p>In {all["right, with another possible date"]} more, the digits also fit a second date. The screen shows both, and the lead decides if the answers differ.</p>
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
                  <td>{SHORT[r.result]}{r.dates.length > 0 && <small>{r.dates.join(" or ")}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2>{photos.totals.pictures} photos of real packages</h2>
        <p>Taken by strangers, from Wikimedia Commons. Two AI models read each one, then code worked out the date.</p>
        <ul className="score">
          <li><b>{photos.totals.right}</b> right</li>
          <li><b>{photos.totals["to the lead"]}</b> to the lead</li>
          <li><b>{photos.totals.wrong}</b> wrong</li>
        </ul>
        <p>This is a small test. Most are from outside the US, and none shows a day-of-year code like <span className="mono">4193</span>.</p>
        <details>
          <summary>Why {photos.totals["to the lead"]} went to the lead</summary>
          <p>Each model copied the printed date correctly on {photos.totals["first look copied the date"]} of {photos.totals.pictures}. For {photos.totals["a perfect copy would also go to the lead"]} photos even a perfect copy goes to the lead, because the pack shows two dates with no words or a format the decoder does not take.</p>
          <p>For {twoDates} of the {photos.totals.right} right ones the pack does not say if the day or the month comes first. The screen shows both dates.</p>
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
