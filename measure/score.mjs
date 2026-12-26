// One rule for scoring an answer, used for the page, for the chatbots and for the photos.

/** The dates on the last DATE line. An empty list means it did not give one. */
export function datesIn(reply) {
  const line = reply.split("\n").filter((l) => /DATE\s*:/i.test(l)).at(-1) ?? "";
  return { dates: [...new Set(line.match(/\d{4}-\d{2}(?:-\d{2})?/g) ?? [])], unsure: /can.?t tell|cannot tell|unsure|unknown/i.test(line) || !line };
}

// A source can give a full date, a month, a year, or a month and day with no year. An answer with only a month counts if the month is right.
const same = (date, truth) => (/^\d{4}/.test(truth) ? date.startsWith(truth) || truth.startsWith(date) : date.endsWith(truth));

/** One rule for the chatbot and for ours. */
export function score(dates, unsure, row) {
  const hit = dates.some((d) => same(d, row.truth));
  if (hit) return dates.length === 1 ? "right" : "right, with more than one date";
  if (row.dayNumberIs && dates.some((d) => same(d, row.dayNumberIs))) return "right by the digits, source is a day off";
  if (!dates.length || unsure) return "asks a person";
  return "wrong";
}
