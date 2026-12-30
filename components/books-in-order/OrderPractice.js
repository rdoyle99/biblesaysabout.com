"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { trackStudioGoal } from "@/lib/studio/trackClient";
import { STORE_KEY, answer, buildSections, carryOn, firstTry, nextSection, readScores, startRun, withScore } from "./practice.mjs";

const BUTTON =
  "min-h-11 rounded-lg border px-3 py-2 text-sm font-medium touch-manipulation transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const PRIMARY = "inline-flex items-center gap-1.5 border-primary bg-primary text-primary-foreground hover:bg-primary-hover";

/** groups: [{ id, label, names }]. Names only, so the word data stays on the server. */
export default function OrderPractice({ groups, mode }) {
  const sections = buildSections(groups);
  const all = groups.flatMap((g) => g.names);
  const [run, setRun] = useState(() => startRun(all, sections[0]));
  const [scores, setScores] = useState({});
  const started = useRef(false);
  const heading = useRef(null);

  useEffect(() => {
    try {
      setScores(readScores(window.localStorage.getItem(STORE_KEY), sections));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const section = sections.find((s) => s.id === run.sectionId);
  const upNext = run.done ? nextSection(sections, scores, run.sectionId) : null;
  const track = (name, meta) => trackStudioGoal(name, { skipServer: true, meta: { page: mode, ...meta } });

  function begin(s) {
    setRun(startRun(all, s, Date.now() % 1000000));
    heading.current?.focus({ preventScroll: true });
  }

  function choose(choice) {
    if (!started.current) {
      started.current = true;
      track("books_order_practice_start", { section: run.sectionId });
    }
    const next = answer(all, run, choice);
    setRun(next);
    if (next.done && !run.done) {
      track("books_order_practice_finish", { section: next.sectionId, score: `${firstTry(next)}/${next.total}` });
      heading.current?.focus({ preventScroll: true });
      setScores((old) => {
        const saved = withScore(old, next);
        try {
          // Merge: the Old and New Testament pages share one record with the 66-book page.
          const stored = JSON.parse(window.localStorage.getItem(STORE_KEY) || "{}");
          window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...stored, ...saved }));
        } catch {}
        return saved;
      });
    }
  }

  function goOn() {
    setRun(carryOn(all, run));
    heading.current?.focus({ preventScroll: true });
  }

  const q = run.question;
  const prompt = run.done
    ? `${section.label}: ${firstTry(run)} of ${run.total} right on the first try`
    : q.after
      ? `Which book comes after ${q.after}?`
      : "Which book comes first?";

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Choose a section to practice">
        {sections.map((s) => {
          const on = s.id === run.sectionId;
          const perfect = scores[s.id] === s.names.length;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => begin(s)}
              className={`${BUTTON} inline-flex items-center gap-1.5 ${on ? "border-primary text-primary bg-card" : "bg-card text-muted-foreground hover:text-foreground"}`}
            >
              {perfect ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : null}
              {s.label}
              <span className="font-mono text-xs tabular-nums">
                {scores[s.id] === undefined ? s.names.length : `${scores[s.id]}/${s.names.length}`}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border bg-card p-5 md:p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 ref={heading} tabIndex={-1} aria-live="polite" className="text-xl font-semibold text-balance focus:outline-none">
            {prompt}
          </h3>
          {run.done ? null : (
            <span className="shrink-0 pt-1 font-mono text-xs text-muted-foreground tabular-nums">
              {run.placed.length} of {run.total}
            </span>
          )}
        </div>

        {run.done ? (
          <div className="mt-4">
            {run.missed.length ? (
              <>
                <p className="text-sm text-muted-foreground">Go over these before your next try:</p>
                <ul className="mt-2 space-y-1 text-sm font-medium">
                  {run.missed.map((b) => {
                    const before = all[all.indexOf(b) - 1];
                    return <li key={b}>{before ? `${before}, then ${b}` : `${b} comes first`}</li>;
                  })}
                </ul>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">You know this section. Say it aloud once from memory: {section.names.join(", ")}.</p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {upNext ? (
                <button type="button" onClick={() => begin(upNext)} className={`${BUTTON} ${PRIMARY}`}>
                  Practice {upNext.label}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : null}
              <button type="button" onClick={() => begin(section)} className={`${BUTTON} inline-flex items-center gap-1.5 bg-card hover:bg-muted`}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Try this section again
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {q.choices.map((c, i) => {
                const right = run.wrong && c === q.answer;
                const wrong = run.wrong === c;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-disabled={Boolean(run.wrong)}
                    onClick={() => choose(c)}
                    className={`${BUTTON} text-left ${right ? "border-primary bg-primary text-primary-foreground" : wrong ? "bg-muted text-muted-foreground line-through" : run.wrong ? "bg-card text-muted-foreground" : "bg-card hover:border-primary"}`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 min-h-24 sm:min-h-14" aria-live="polite">
              {run.wrong ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm">
                    {q.after ? `${q.after}, then ` : "It starts with "}
                    <strong>{q.answer}</strong>. This one will come back.
                  </p>
                  <button type="button" onClick={goOn} className={`${BUTTON} ${PRIMARY}`}>
                    Next question
                  </button>
                </div>
              ) : run.placed.length ? (
                <p className="text-sm text-muted-foreground leading-relaxed">Placed so far: {all.filter((b) => run.placed.includes(b)).join(", ")}</p>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">Scroll up to check the list any time. Missed books come back at the end.</p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
