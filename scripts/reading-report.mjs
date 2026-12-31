// Local reporting only. Use the existing Pulse client, never bundle it into Next.
// node --env-file=$HOME/.claude/secrets/pulse.env scripts/reading-report.mjs 2026-12-31
import { sql } from "../../pulse/api/_lib.js";
import { isReadingPage } from "../lib/readingTime.mjs";

const since = process.argv[2] || "2026-12-31"; // First complete Eastern day
if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw Error("Expected YYYY-MM-DD");
const db = sql();
try {
  const rows = await db`
    with events as (
      select case when goal_name='reading_time' then meta->>'article' else path end article,
             event_type, goal_name, meta
      from pulse.events where project_slug='biblesaysabout'
        and ts >= (${since}::date::timestamp at time zone 'America/New_York')
        and (event_type='pageview' or goal_name='reading_time')
    )
    select article, count(*) filter (where event_type='pageview')::int as views,
           sum(case when goal_name='reading_time' and meta->>'seconds' ~ '^[0-9]+$'
                    then (meta->>'seconds')::int else 0 end)::int as seconds
    from events group by article order by views desc`;
  const pages = rows.filter(row => isReadingPage(row.article));
  const sum = key => pages.reduce((n, row) => n + row[key], 0);
  const rate = row => ({ ...row, secondsPerView: row.views && row.seconds ? +(row.seconds / row.views).toFixed(1) : null });
  console.log("Since", since, "ET, including today. Null means no timing signal.");
  console.table([rate({ article: "All tracked pages", views: sum("views"), seconds: sum("seconds") }), ...pages.slice(0, 20).map(rate)]);
} finally {
  await db.end();
}
