/* WHY: the "which book comes next?" drill on the three books-in-order pages.
 *
 * A reader who searches for the ordered list usually needs to know it by heart
 * (Sunday school, finding a passage in a paper Bible). Reciting an order is a chain
 * of "after X comes Y" links, so every question asks for one link, in order.
 *
 * Rules kept here, away from React, so the selftest runs the real code:
 * - Sections come from the page's own groups. A one-book group (Acts, Revelation)
 *   joins the section before it, because one book has no order to learn.
 * - The first question of a section asks for the join with the section before,
 *   which is where people reciting section by section get stuck.
 * - Wrong choices are close neighbors, mostly later books, so the trail of books
 *   already placed does not give the answer away.
 * - A missed link comes back at the end of the run until it is right. The score
 *   counts first tries only.
 * - Saved scores are untrusted input: anything malformed is dropped.
 */

export const STORE_KEY = "bsa_books_order_v1";
const CHOICES = 4;

/** groups: [{ id, label, names: [..] }] in canon order */
export function buildSections(groups) {
  const out = [];
  for (const g of groups) {
    const prev = out.at(-1);
    if (g.names.length === 1 && prev) {
      prev.names = [...prev.names, ...g.names];
      prev.label = `${prev.label} and ${g.names[0]}`;
    } else out.push({ id: g.id, label: g.label, names: [...g.names] });
  }
  return out;
}

/** Small seeded generator: the server and the browser draw the same first question */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeQuestion(allNames, answer, rand) {
  const at = allNames.indexOf(answer);
  if (at < 0) throw new Error(`Unknown book: ${answer}`);
  const after = shuffle(allNames.slice(at + 1, at + 6), rand);
  const before = allNames.slice(0, Math.max(0, at - 1)).reverse();
  const wrong = [...after.slice(0, CHOICES - 1), ...before].slice(0, CHOICES - 1);
  return { after: at > 0 ? allNames[at - 1] : null, answer, choices: shuffle([answer, ...wrong], rand) };
}

export function startRun(allNames, section, seed = 1) {
  const [first, ...queue] = section.names;
  return {
    sectionId: section.id,
    total: section.names.length,
    seed,
    asked: 1,
    queue,
    question: makeQuestion(allNames, first, seeded(seed)),
    placed: [],
    missed: [],
    wrong: null,
    done: false,
  };
}

function advance(allNames, run, queue) {
  if (!queue.length) return { ...run, queue, question: null, wrong: null, done: true };
  const [next, ...rest] = queue;
  const asked = run.asked + 1;
  return { ...run, queue: rest, asked, wrong: null, question: makeQuestion(allNames, next, seeded(run.seed + asked * 7919)) };
}

// Measure each section attempt once, even if the first choice was wrong.
export function startsAttempt(run, next) {
  return next !== run && run.asked === 1 && !run.wrong;
}

export function answer(allNames, run, choice) {
  if (run.done || run.wrong || !run.question.choices.includes(choice)) return run;
  const book = run.question.answer;
  if (choice === book) return advance(allNames, { ...run, placed: [...run.placed, book] }, run.queue);
  return { ...run, wrong: choice, missed: run.missed.includes(book) ? run.missed : [...run.missed, book] };
}

/** After a miss: move on, and bring the missed book back at the end */
export function carryOn(allNames, run) {
  if (!run.wrong) return run;
  return advance(allNames, run, [...run.queue, run.question.answer]);
}

export const firstTry = (run) => run.total - run.missed.length;

export function readScores(raw, sections) {
  let data;
  try {
    data = JSON.parse(raw || "{}");
  } catch {
    return {};
  }
  const out = {};
  for (const s of sections) {
    const n = data?.[s.id];
    if (Number.isInteger(n) && n >= 0 && n <= s.names.length) out[s.id] = n;
  }
  return out;
}

export function withScore(scores, run) {
  if (!run.done) return scores;
  return { ...scores, [run.sectionId]: Math.max(scores[run.sectionId] ?? 0, firstTry(run)) };
}

/** The next section not yet perfect, looking forward from this one and wrapping round */
export function nextSection(sections, scores, currentId) {
  const at = sections.findIndex((s) => s.id === currentId);
  const order = [...sections.slice(at + 1), ...sections.slice(0, at)];
  return order.find((s) => scores[s.id] !== s.names.length) || null;
}
