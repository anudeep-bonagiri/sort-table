import codes from "../measure/results.json" with { type: "json" };
import notices from "../measure/notice-photos-results.json" with { type: "json" };
import photos from "../measure/real-photos.json" with { type: "json" };
import drawn from "../measure/drawn-can.json" with { type: "json" };
import SortScene from "./scene/SortScene.tsx";
import OwnStamp from "./own-stamp.tsx";
import RecordedRun, { type Run } from "./recorded-run.tsx";

const all = codes.totals.all;
const caught = all["right, with more than one date"] + all["right by the digits, source is a day off"];
const shots = notices.totals.ours.all;
const tested = `On ${shots.photos} photos of US packs: ${shots.right + shots["right, with more than one date"]} right, ${shots["asks a person"]} to the lead, ${shots.wrong} wrong. Tested on ${all.codes} real date codes: ${all.right} right, ${caught} right with a catch, ${all["to the lead"]} to the lead, ${all.wrong} wrong.`;

// The replies come straight from the saved test results, so they cannot drift from what the models said.
const saved = (file: string) => photos.rows.find((r) => r.file === file)!;
const milk = saved("44.jpg"), lid = saved("47.jpg");
const RUNS: Run[] = [
  {
    id: "milk", tab: "Real can", src: "recorded/condensed-milk-can.jpg", alt: "The bottom of a can of condensed milk, stamped 21-09-2014",
    looks: milk.looks, food: "can-low-acid", foodBy: "hand", note: "Both also misread the clock time under it, 19:38. Only the date counts.",
    credit: { by: "Davebhanlds", license: milk.license, licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/", page: milk.page },
  },
  {
    id: "lid", tab: "They disagree", src: "recorded/can-lid.jpg", alt: "A can lid with two dates, each printed twice in different numerals",
    looks: lid.looks, food: "can-low-acid", foodBy: "hand", note: "Both got the plain dates. The Arabic numerals beside them came out differently. The code does not take this format either.",
    credit: { by: "Gaurav Dhwaj Khadka", license: lid.license, licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/", page: lid.page },
  },
  { id: "drawn", tab: "Drawn can", src: "drawn/drawn-can.jpg", alt: "A drawing of a can of sweet corn stamped 4193", note: "This one is a drawing.", looks: drawn.rows[0].looks, food: drawn.rows[0].food[0], foodBy: "ai" },
];

export default function Page() {
  return (
    <>
      <SortScene />
      <RecordedRun runs={RUNS} models={photos.models} tested={tested} />
      <OwnStamp tested={tested} />
    </>
  );
}
