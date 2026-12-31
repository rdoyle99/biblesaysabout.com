/*
 * WHY
 * SSA publishes the five highest ranked names per state and sex.
 * Count positions in these lists rather than estimating missing birth counts.
 * Every state contributes the same ten slots each year.
 * Compare the same states and the same two years in every view.
 * The five ranks remain in source order so readers can check every match.
 * A shared spelling is evidence of a match, never of a parent's intent.
 * Require a personal name in the KJV or WEB, checked at the cited verse.
 * This includes rare spellings such as Lucas and Jose.
 * Place names, common nouns and modern variants are outside this question.
 * Treat every distinct spelling separately, even for the same person.
 * The downloadable file is also the input to the rendered study.
 * Refuse duplicate or missing groups rather than altering the denominator.
 * The state notes, national totals and machine summary share one calculation.
 */
export const path = "/biblical-baby-names-by-state";
export const published = "2026-12-31";
export const evidence = {
  Abigail: "1 Samuel 25:3",
  Alexander: "Mark 15:21",
  Andrew: "Matthew 4:18",
  Anna: "Luke 2:36",
  Daniel: "1 Chronicles 3:1",
  Elijah: "1 Kings 17:1",
  Elizabeth: "Luke 1:5",
  Ethan: "1 Kings 4:31",
  Hannah: "1 Samuel 1:2",
  Isaiah: "2 Kings 19:2",
  Jacob: "Genesis 25:26",
  James: "Matthew 4:21",
  John: "Matthew 3:1",
  Jose: "Luke 3:29",
  Joseph: "Genesis 30:24",
  Joshua: "Exodus 17:9",
  Julia: "Romans 16:15",
  Levi: "Genesis 29:34",
  Lucas: "Philemon 1:24",
  Luke: "Colossians 4:14",
  Matthew: "Matthew 9:9",
  Michael: "Numbers 13:13",
  Noah: "Genesis 5:29",
  Samuel: "1 Samuel 1:20",
  Sarah: "Genesis 17:15",
};
export const anchor = (state) => state.toLowerCase().replaceAll(" ", "-");
export const matched = (names) =>
  names.filter((n) => Object.hasOwn(evidence, n));
export function study(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (
    header !== "year,group,state,first,second,third,fourth,fifth" ||
    lines.length !== 200
  )
    throw Error("Incomplete SSA table");
  const states = new Map();
  for (const line of lines) {
    const [year, group, state, ...names] = line.split(",");
    const key = group + year;
    const row = states.get(state) || { state };
    if (
      !["2000", "2025"].includes(year) ||
      !["girls", "boys"].includes(group) ||
      !/^[A-Z][a-z]+( [A-Z][a-z]+)*$/.test(state) ||
      row[key] ||
      names.length !== 5 ||
      new Set(names).size !== 5 ||
      names.some((n) => !/^[A-Z][a-z]+$/.test(n))
    )
      throw Error("Invalid SSA row " + line);
    row[key] = names;
    states.set(state, row);
  }
  const rows = [...states.values()];
  if (rows.length !== 50 || rows.some((r) => Object.keys(r).length !== 5))
    throw Error("Missing state");
  function summarize(year) {
    const girls = matched(rows.flatMap((r) => r["girls" + year]));
    const boys = matched(rows.flatMap((r) => r["boys" + year]));
    const names = [...girls, ...boys];
    const counts = Object.fromEntries(
      Object.keys(evidence).map((n) => [
        n,
        names.filter((x) => x === n).length,
      ]),
    );
    return {
      girls: girls.length,
      boys: boys.length,
      total: names.length,
      counts,
    };
  }
  const old = summarize(2000),
    now = summarize(2025);
  const answer = `Noah made the boys’ top five in ${now.counts.Noah} states in 2025, up from ${old.counts.Noah} in 2000. Jacob went from ${old.counts.Jacob} states to ${now.counts.Jacob}. Across both lists, biblical names held ${now.total} of 500 state top-five spots in 2025, down from ${old.total} in 2000.`;
  return { rows, old, now, answer };
}
export function localStory(row) {
  const count = (year) =>
    matched([...row["girls" + year], ...row["boys" + year]]).length;
  const ranks = ["boys", "girls"].flatMap((group) =>
    row[group + "2025"]
      .map((n, i) =>
        evidence[n] ? n + " (No. " + (i + 1) + " for " + group + ")" : null,
      )
      .filter(Boolean),
  );
  const lead = `In ${row.state}, biblical names held ${count(2025)} of the 10 spots across the girls’ and boys’ top five in 2025, compared with ${count(2000)} in 2000.`;
  if (!ranks.length) return lead;
  if (ranks.length === 1)
    return lead + " The only 2025 match was " + ranks[0] + ".";
  return (
    lead +
    " The 2025 matches were " +
    new Intl.ListFormat("en-US").format(ranks) +
    "."
  );
}
