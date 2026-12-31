/* Build a custom reading plan: pick a section, a number of days and a start date; copy it or print it */

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Music, Sparkles, Mail } from "lucide-react";
import { SCOPES, buildPlan, planStats, minutesLabel } from "@/lib/readingPlan";
import { SAMPLE_SHOWCASE } from "@/lib/studio/config";
import { trackStudioGoal } from "@/lib/studio/trackClient";
import { openConversionModal } from "@/components/studio/ConversionModalLayer";

const PRESETS = [30, 60, 90, 180, 365];

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ReadingPlanGenerator() {
  const [scope, setScope] = useState("bible");
  const [days, setDays] = useState(365);
  const [start, setStart] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setStart(iso(new Date())), []);

  const plan = useMemo(() => buildPlan(scope, Math.min(Math.max(Number(days) || 1, 1), 1200)), [scope, days]);
  const stats = useMemo(() => planStats(plan), [plan]);
  const dates = useMemo(() => {
    if (!start) return null;
    const [y, m, d] = start.split("-").map(Number);
    return plan.map((_, i) =>
      new Date(y, m - 1, d + i).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    );
  }, [plan, start]);

  const planResourceLabel = `${stats.days}-Day ${SCOPES[scope].label} Reading Plan`;
  const buildPlanSummary = () => {
    const firstFive = plan
      .slice(0, 5)
      .map((p, i) => `Day ${p.day}${dates ? ` (${dates[i]})` : ""}: ${p.ref}`)
      .join("\n");
    return [
      `${planResourceLabel} (${stats.avgWords.toLocaleString("en-US")} words/day, ${minutesLabel(stats.avgMinutes)} a day)`,
      `First 5 days:`,
      firstFive,
    ].join("\n");
  };

  const openPlanEmailModal = (trigger) => {
    openConversionModal({
      mode: "study",
      resourceLabel: planResourceLabel,
      planSummary: buildPlanSummary(),
      storyId: storyForScope,
      trigger,
    });
  };

  const asText = () => plan.map((p, i) => `Day ${p.day}${dates ? ` (${dates[i]})` : ""}: ${p.ref}`).join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard blocked: the table is on the page */
    }
  };

  const storyForScope = scope === "nt" || scope === "gospels" ? "nativity" : "noah";
  const inputClass =
    "w-full rounded-lg border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="rounded-xl border bg-card p-5 md:p-6">
      <div className="grid md:grid-cols-3 gap-4">
        <label className="block text-sm font-medium">
          What to read
          <select className={`${inputClass} mt-1`} value={scope} onChange={(e) => setScope(e.target.value)}>
            {Object.entries(SCOPES).map(([id, s]) => (
              <option key={id} value={id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Days to finish
          <input
            className={`${inputClass} mt-1`}
            type="number"
            min="1"
            max="1200"
            inputMode="numeric"
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          Start date
          <input
            className={`${inputClass} mt-1`}
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setDays(n)}
            className={`rounded-full border px-3 py-1 text-sm ${
              Number(days) === n ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
            }`}
          >
            {n} days
          </button>
        ))}
      </div>

      <p className="mt-5 text-lg font-medium leading-relaxed" aria-live="polite">
        {stats.days} days: about {stats.avgWords.toLocaleString("en-US")} words a day, {minutesLabel(stats.avgMinutes)}{" "}
        of silent reading,{" "}
        {stats.minChapters === stats.maxChapters ? stats.minChapters : `${stats.minChapters} to ${stats.maxChapters}`}{" "}
        chapters a day.
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Lightest day {stats.minWords.toLocaleString("en-US")} words ({stats.lightest.ref}), heaviest{" "}
        {stats.maxWords.toLocaleString("en-US")} ({stats.heaviest.ref}).
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openPlanEmailModal("reading_plan_email_btn")}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#16213E] hover:bg-[#22325C] text-white font-semibold px-4 py-2 text-sm shadow-sm transition-colors touch-manipulation"
        >
          <Mail className="w-4 h-4 text-[#E9C46A]" />
          Email My {stats.days}-Day Plan + Free Scripture Songs
        </button>
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          {copied ? "Copied" : "Copy plan as text"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          Print
        </button>
      </div>

      {/* Post-action result companion card directly fixing UserProof finding 704463e8-ba8e-4b60-ae44-08d1ae51a4a4 */}
      <div className="mt-5 rounded-xl border border-[#E4DDD0] bg-[#FAF6F0] p-4 md:p-5 text-[#16213E] space-y-3">
        <div className="flex flex-col gap-3">
          <div className="space-y-1">
            <p className="font-bold text-base text-[#16213E]">
              Stick With Your {stats.days}-Day {SCOPES[scope].label} Plan Through Sight &amp; Song
            </p>
            <p className="text-xs md:text-sm text-[#2B3A55] leading-relaxed">
              Visual and auditory learners finish reading plans far more consistently when they can hear verbatim Scripture sung on walks and watch weekly animated Bible episodes, or share a personalized 3D Bible movie with their kids or grandkids.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/club?from=/bible-reading-plan"
              onClick={() =>
                trackStudioGoal("cta_click", {
                  stepId: "reading_plan_club",
                  entryPage: "/bible-reading-plan",
                  storySlug: storyForScope,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16213E] hover:bg-[#22325C] text-white font-bold text-xs md:text-sm px-4 py-2.5 shadow touch-manipulation"
            >
              <Music className="w-4 h-4 text-[#E9C46A]" />
              Try Verbatim Scripture Songs ($1 for 7 Days)
            </Link>
            <Link
              href="/study?from=/bible-reading-plan"
              prefetch={false}
              rel="nofollow"
              onClick={() =>
                trackStudioGoal("cta_click", {
                  stepId: "reading_plan_binder",
                  entryPage: "/bible-reading-plan",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#14533C]/40 bg-white hover:bg-[#F2ECE1] text-[#14533C] font-bold text-xs md:text-sm px-4 py-2.5 touch-manipulation"
            >
              Printable 66-Book Study Binder ($9 PDF)
            </Link>
            <Link
              href={`/create?story=${storyForScope}&occ=sunday_school&from=/bible-reading-plan`}
              prefetch={false}
              rel="nofollow"
              onClick={() =>
                trackStudioGoal("cta_click", {
                  stepId: "reading_plan_studio",
                  entryPage: "/bible-reading-plan",
                  storySlug: storyForScope,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#16213E]/30 bg-white hover:bg-[#F2ECE1] text-[#16213E] font-bold text-xs md:text-sm px-4 py-2.5 touch-manipulation"
            >
              <Sparkles className="w-4 h-4 text-[#C88A18]" />
              Personalized 3D Kids Bible Movie
            </Link>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1 border-t border-[#E4DDD0]/80">
          <span className="text-xs font-semibold text-[#14533C] shrink-0">
            Free Sample ({SAMPLE_SHOWCASE.verbatimSongs[0].reference}, Verbatim WEB):
          </span>
          <audio
            controls
            preload="none"
            src={SAMPLE_SHOWCASE.verbatimSongs[0].audioUrl}
            className="w-full sm:max-w-sm h-8"
          />
        </div>
      </div>

      <div className="mt-4 max-h-[28rem] overflow-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 border-b bg-muted">
            <tr>
              <th className="p-2 font-semibold">Day</th>
              <th className="p-2 font-semibold">Date</th>
              <th className="p-2 font-semibold">Reading</th>
              <th className="p-2 font-semibold text-right">Time</th>
            </tr>
          </thead>
          <tbody>
            {plan.map((p, i) => (
              <tr key={p.day} className="border-b last:border-0">
                <td className="p-2 tabular-nums">{p.day}</td>
                <td className="p-2 whitespace-nowrap text-muted-foreground">{dates ? dates[i] : ""}</td>
                <td className="p-2">{p.ref}</td>
                <td className="p-2 text-right tabular-nums whitespace-nowrap">{minutesLabel(p.minutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
