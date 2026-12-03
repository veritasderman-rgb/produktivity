"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { localePath } from "@/lib/i18n";
import { prepareField, searchIndex } from "@/lib/search";

export type SearchDoc = {
  type: "tip" | "kapitola" | "ai" | "rozhovor" | "agent" | "prompt";
  slug: string;
  title: string;
  excerpt: string;
};

const T = {
  cs: {
    typeLabel: { tip: "Tip", kapitola: "Příručka", ai: "AI novinka", rozhovor: "Rozhovor", agent: "Agenti", prompt: "Prompty" } as Record<
      SearchDoc["type"],
      string
    >,
    placeholder: "Hledat napříč webem… (např. „pomodoro“, „Excel“, „delegování“)",
    aria: "Hledat napříč webem",
    results: (n: number) => (n === 1 ? "výsledek" : n >= 2 && n <= 4 ? "výsledky" : "výsledků"),
    partial: "Všechna slova najednou se nikde nenašla. Tohle jsou nejbližší shody:",
    empty:
      "Nic nenalezeno. Zkuste jiné slovo — nebo napište, co vám chybí, a rutina to doplní.",
  },
  en: {
    typeLabel: { tip: "Tip", kapitola: "Handbook", ai: "AI update", rozhovor: "Interview", agent: "Agents", prompt: "Prompts" } as Record<
      SearchDoc["type"],
      string
    >,
    placeholder: "Search the whole site… (e.g. “pomodoro”, “Excel”, “delegation”)",
    aria: "Search the whole site",
    results: (n: number) => (n === 1 ? "result" : "results"),
    partial: "No page contains all of those words. These are the closest matches:",
    empty:
      "Nothing found. Try another word — or tell us what you are missing and the daily routine will add it.",
  },
};

const typeHref: Record<SearchDoc["type"], string> = {
  tip: "/tipy",
  kapitola: "/prirucka",
  ai: "/ai",
  rozhovor: "/rozhovory",
  agent: "/agenti",
  prompt: "/prompty",
};

/** Kolik výsledků se vypíše najednou. */
const LIMIT = 40;

export function SearchAll({
  docs,
  locale = "cs",
  initialQuery = "",
}: {
  docs: SearchDoc[];
  locale?: "cs" | "en";
  initialQuery?: string;
}) {
  const t = T[locale] ?? T.cs;
  const [query, setQuery] = useState(initialQuery);

  // Normalizace a dělení na slova se dělá jednou, ne při každém úhozu.
  const index = useMemo(
    () =>
      docs.map((d) => ({
        item: d,
        title: prepareField(d.title),
        excerpt: prepareField(d.excerpt),
        // Sbírka promptů má stejný název jako její návod — návod má být výš.
        boost: d.type === "prompt" ? -3 : 0,
      })),
    [docs],
  );

  const outcome = useMemo(() => searchIndex(index, query, LIMIT), [index, query]);
  const results = outcome.items;

  return (
    <div>
      <input
        type="search"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.placeholder}
        aria-label={t.aria}
        className="w-full border-[1.5px] border-hairline-strong bg-card px-5 py-4 text-[16px] outline-offset-[-2px]"
      />
      {query.trim().length >= 2 && (
        <p className="eyebrow mt-4 text-faint">
          {outcome.total} {t.results(outcome.total)}
        </p>
      )}
      {outcome.partial && <p className="mt-3 text-[14.5px] text-muted">{t.partial}</p>}
      <ul className="mt-4 grid gap-3">
        {results.map((d) => (
          <li key={d.type + d.slug} className="border border-hairline bg-card p-4 transition-colors hover:border-hairline-strong">
            <p className="eyebrow mb-1 text-faint">{t.typeLabel[d.type]}</p>
            <Link
              href={localePath(locale, `${typeHref[d.type]}/${d.slug}`)}
              className="draw-link text-[16px] font-bold"
            >
              {d.title}
            </Link>
            <p className="mt-1 font-serif text-[13.5px] leading-relaxed text-muted">{d.excerpt}</p>
          </li>
        ))}
      </ul>
      {query.trim().length >= 2 && results.length === 0 && (
        <p className="mt-6 border border-hairline bg-card p-6 text-[14.5px] text-muted">
          {t.empty}
        </p>
      )}
    </div>
  );
}
