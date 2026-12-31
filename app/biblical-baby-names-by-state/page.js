import { readFileSync } from "node:fs";
import Link from "next/link";
import { SITE, getWord } from "@/lib/bibleData";
import { JsonLd, Breadcrumbs } from "@/components/DataBits";
import { combineSchemas, generateBreadcrumbSchema } from "@/lib/schema";
import {
  path,
  published,
  evidence,
  anchor,
  study,
  localStory,
} from "@/lib/babyNames.mjs";
import { Copy, Jump } from "./Actions";

const url = SITE + path;
const csv = "/data/ssa-top-five.csv";
const { rows, old, now, answer } = study(
  readFileSync(process.cwd() + "/public" + csv, "utf8"),
);
const title = "Biblical Baby Names by State | 2025 vs. 2000";
export const metadata = {
  title: { absolute: title },
  description: answer,
  alternates: { canonical: url },
  openGraph: { title, description: answer, url, type: "article" },
};
const source =
  "Source: Bible Says About analysis of Social Security Administration rankings. Exact personal names in the KJV or WEB. ";
const link = "text-primary underline underline-offset-4";
const headings = "text-2xl font-bold tracking-tight mb-4";
const crumbs = [
  { name: "Home", href: "/" },
  { name: "Bible names", href: "/bible-names" },
  { name: "Baby names by state", href: path },
];
const names = Object.keys(evidence).sort(
  (a, b) => now.counts[b] - now.counts[a] || old.counts[b] - old.counts[a],
);
const schema = combineSchemas(
  generateBreadcrumbSchema(
    crumbs.map((c) => ({ name: c.name, url: SITE + c.href })),
  ),
  {
    "@type": "Dataset",
    name: title,
    url,
    description: answer,
    datePublished: published,
    creator: { "@type": "Organization", name: "Bible Says About", url: SITE },
    distribution: {
      "@type": "DataDownload",
      contentUrl: SITE + csv,
      encodingFormat: "text/csv",
    },
    isBasedOn: [2000, 2025].map(
      (year) =>
        "https://www.ssa.gov/oact/babynames/state/top5_" + year + ".html",
    ),
  },
);

function Ranks({ row, group }) {
  return (
    <div>
      <h4 className="font-semibold capitalize">{group}</h4>
      <div className="grid grid-cols-[2rem_1fr_1fr] text-sm py-1 text-muted-foreground">
        <span>#</span>
        <span>2000</span>
        <span>2025</span>
      </div>
      {row[group + "2025"].map((name, i) => (
        <div
          className="grid grid-cols-[2rem_1fr_1fr] py-1 border-t text-sm"
          key={name}
        >
          <span className="text-muted-foreground">{i + 1}</span>
          {[row[group + "2000"][i], name].map((n, j) =>
            evidence[n] ? (
              <a
                key={j}
                href={"#name-" + n}
                className={link + " font-semibold"}
              >
                {n}
              </a>
            ) : (
              <span key={j}>{n}</span>
            ),
          )}
        </div>
      ))}
    </div>
  );
}

export default function BabyNames() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <JsonLd data={schema} />
      <Breadcrumbs items={crumbs} />
      <h1 className="text-4xl md:text-5xl tracking-tight font-bold text-balance mb-5">
        Biblical baby names by state
      </h1>
      <p className="text-xl leading-relaxed">{answer}</p>
      <p className="mt-3 text-muted-foreground">
        Each state has five spots for girls and five for boys. These numbers
        count rankings. They don’t tell us the percentage of babies given a
        biblical name.
      </p>
      <div
        id="top-names"
        className="scroll-mt-24 my-6 grid sm:grid-cols-2 items-center gap-4"
      >
        <Jump states={rows.map((r) => [r.state, anchor(r.state)])} />
        <div className="sm:pl-5">
          <Copy text={answer + " " + source + url} />
          <a className={link + " text-sm"} href={csv} download>
            Download all 1,000 rankings (CSV)
          </a>
        </div>
      </div>
      <section className="rounded-2xl bg-card border p-5 md:p-7" id="changes">
        <h2 className={headings}>Noah rose as Jacob and Hannah fell</h2>
        <p className="text-sm text-muted-foreground mb-5">
          States where each name made the top five, out of 50
        </p>
        {["Noah", "Jacob", "Hannah", "James"].map((n) => (
          <div key={n} className="grid grid-cols-[5rem_1fr] items-center mb-4">
            <a href={"#name-" + n} className={link}>
              {n}
            </a>
            <div>
              {[
                [2000, old],
                [2025, now],
              ].map(([year, data]) => (
                <div
                  key={year}
                  className="flex items-center gap-2 text-sm tabular-nums"
                >
                  {year}
                  <div className="bg-muted flex-1 rounded-full overflow-hidden h-2">
                    <div
                      className={
                        year === 2000
                          ? "bg-slate-500 h-full"
                          : "bg-primary h-full"
                      }
                      style={{ width: data.counts[n] * 2 + "%" }}
                    />
                  </div>
                  <strong className="w-6 text-right">{data.counts[n]}</strong>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="leading-relaxed">
          Hawaii was the only state with Noah in its boys’ top five in 2000. By
          2025, Noah ranked first in{" "}
          {rows.filter((r) => r.boys2025[0] === "Noah").length} states. On the
          girls’ side, matches fell from {old.girls} spots to {now.girls}.
          Elizabeth took all three, in Alabama, Mississippi and Wyoming.
        </p>
        <a href="#method" className={link + " inline-block mt-3"}>
          Which names count?
        </a>
      </section>
      <section id="method" className="py-10 scroll-mt-20">
        <h2 className={headings}>How we checked the names</h2>
        <p>
          We compared the Social Security Administration’s state lists for{" "}
          <a
            className={link}
            href="https://www.ssa.gov/oact/babynames/state/top5_2000.html"
          >
            2000
          </a>{" "}
          and{" "}
          <a
            className={link}
            href="https://www.ssa.gov/oact/babynames/state/top5_2025.html"
          >
            2025
          </a>
          . Each of the 50 states counts equally. We left out Washington, DC.
        </p>
        <p className="my-4">
          We counted exact spellings used for people in the King James Version
          or World English Bible. Lucas qualifies in Philemon. We excluded Ava
          (a place), Grace (a word for a quality) and Mateo (a variant of
          Matthew). A match tells us nothing about why a parent picked a name.
        </p>
        <p className="text-sm text-muted-foreground mb-3">
          The numbers below count top-five spots. References are KJV except
          where marked WEB. Follow a linked name to see its verses.
        </p>
        <table className="text-left w-full text-sm tabular-nums">
          <thead>
            <tr>
              <th>Name</th>
              <th>2000</th>
              <th>2025</th>
              <th>Example</th>
            </tr>
          </thead>
          <tbody>
            {names.map((n) => (
              <tr
                key={n}
                id={"name-" + n}
                className="border-t scroll-mt-24 target:bg-amber-100 target:text-slate-900"
              >
                <th className="py-2">
                  {getWord(n.toLowerCase()) ? (
                    <Link className={link} href={"/words/" + n.toLowerCase()}>
                      {n}
                    </Link>
                  ) : (
                    n
                  )}
                </th>
                <td>{old.counts[n]}</td>
                <td>{now.counts[n]}</td>
                <td>
                  {evidence[n]}
                  {n === "Elizabeth" ? " WEB" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <h2 className={headings}>All 50 states</h2>
      <p>
        Underlined names match a person in the Bible. Select one to check the
        verse above.
      </p>
      {rows.map((row) => {
        const id = anchor(row.state),
          story = localStory(row);
        return (
          <section
            id={id}
            key={id}
            className="scroll-mt-20 rounded-xl border bg-card my-5 p-4 md:p-6 target:border-primary"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-2xl font-bold">{row.state}</h3>
              <a className={link + " text-sm"} href={"#" + id}>
                State link
              </a>
            </div>
            <p className="my-3">{story}</p>
            <div className="grid sm:grid-cols-2 gap-4 sm:gap-10">
              {["girls", "boys"].map((g) => (
                <Ranks key={g} row={row} group={g} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between">
              <Copy text={story + " " + source + url + "#" + id} />
              <a className={link + " text-sm"} href="#top-names">
                Change state
              </a>
            </div>
          </section>
        );
      })}
      <Link className={link} href="/bible-names">
        Explore Bible names and their meanings
      </Link>
    </div>
  );
}
