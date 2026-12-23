import Anthropic from "@anthropic-ai/sdk";
import { selectNews, verifyFlash, writeFlash, type FlashDraft } from "@/lib/flash-ai";
import { rejectReason, tidy } from "@/lib/flash-check";
import { collect, fetchArticle, MIN_ARTICLE_CHARS, type Candidate } from "@/lib/flash-feeds";
import { ensureTables, flashDay, flashSql } from "@/lib/flash";
import { MAX_PER_DAY, slotsFor } from "@/lib/flash-schedule";
import { FLASH_SOURCES } from "@/lib/flash-sources";

/** Okno sběru: o něco víc než den, aby mezi běhy nic nepropadlo. Duplicity hlídá adresa zdroje. */
const WINDOW_MS = 30 * 3_600_000;
const CONCURRENCY = 5;
/** Nedokončený běh starší než tohle se považuje za spadlý a další pokus ho převezme. */
const STALE_RUN = "15 minutes";

async function pool<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await work(items[i]);
      }
    }),
  );
  return out;
}

type Outcome = { candidate: Candidate; draft?: FlashDraft; reason?: string };

async function produce(client: Anthropic, candidate: Candidate): Promise<Outcome> {
  try {
    const article = candidate.article ?? (await fetchArticle(candidate.url));
    if (article.length < MIN_ARTICLE_CHARS) return { candidate, reason: "článek se nepodařilo přečíst" };
    const raw = await writeFlash(client, candidate, article);
    if (!raw) return { candidate, reason: "ve zdroji není zpráva" };
    const draft: FlashDraft = {
      topic: tidy(raw.topic).slice(0, 30) || candidate.source,
      titleCs: tidy(raw.titleCs).replace(/\.$/, ""),
      textCs: tidy(raw.textCs),
      titleEn: tidy(raw.titleEn).replace(/\.$/, ""),
      textEn: tidy(raw.textEn),
    };
    const { topic: _topic, ...text } = draft;
    void _topic;
    const reason =
      rejectReason(text, `${candidate.title}\n${candidate.sourceAt}\n${article}`) ??
      (await verifyFlash(client, draft, candidate, article));
    return reason ? { candidate, reason } : { candidate, draft };
  } catch (e) {
    return { candidate, reason: `chyba: ${(e as Error).message}`.slice(0, 200) };
  }
}

/** Denní běh: sebere zprávy, nechá je napsat a zkontrolovat a rozplánuje je do dne. */
export async function runFlash(now: Date = new Date()) {
  const sql = flashSql();
  if (!sql) throw new Error("chybí DATABASE_URL");
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("chybí ANTHROPIC_API_KEY");
  await ensureTables(sql);

  // Zámek na den: cron může přijít dvakrát a záložní běh nesmí psát podruhé.
  const day = flashDay(now);
  const lock = await sql`INSERT INTO flash_runs (day) VALUES (${day})
    ON CONFLICT (day) DO UPDATE SET started_at = now()
      WHERE flash_runs.finished_at IS NULL AND flash_runs.started_at < now() - ${STALE_RUN}::interval
    RETURNING day`;
  if (lock.length === 0) return { day, skipped: "dnešní běh už proběhl nebo právě běží" };

  try {
    const client = new Anthropic();
    const { candidates, failed } = await collect(FLASH_SOURCES, new Date(now.getTime() - WINDOW_MS), now);
    if (candidates.length === 0 && failed.length > FLASH_SOURCES.length / 2) throw new Error(`zdroje neodpovídají: ${failed.join("; ")}`);

    const known = await sql`SELECT url, title_cs, created_at > now() - interval '7 days' AS recent
      FROM flash WHERE created_at > now() - interval '30 days'`;
    const urls = new Set(known.map((k) => k.url as string));
    const fresh = candidates.filter((c) => !urls.has(c.url));
    const recentTitles = known.filter((k) => k.recent).map((k) => k.title_cs as string);

    const chosen = fresh.length > 0 ? await selectNews(client, fresh, recentTitles, MAX_PER_DAY) : [];
    const outcomes = await pool(chosen, (c) => produce(client, c));
    const ready = outcomes.filter((o): o is Outcome & { draft: FlashDraft } => Boolean(o.draft));
    // Samé technické chyby (klíč, kredit, výpadek API) znamenají nezdar, ne den bez zpráv.
    if (ready.length === 0 && outcomes.length > 0 && outcomes.every((o) => o.reason?.startsWith("chyba:"))) {
      throw new Error(outcomes[0].reason);
    }

    const taken = await sql`SELECT publish_at FROM flash WHERE publish_at > ${now.toISOString()}`;
    const slots = slotsFor(day, ready.length, now, taken.map((t) => new Date(t.publish_at as string)));
    const planned = ready.slice(0, slots.length);
    for (const [i, { candidate: c, draft: d }] of planned.entries()) {
      await sql`INSERT INTO flash (url, source, topic, title_cs, text_cs, title_en, text_en, source_at, publish_at)
        VALUES (${c.url}, ${c.source}, ${d.topic}, ${d.titleCs}, ${d.textCs}, ${d.titleEn}, ${d.textEn}, ${c.sourceAt}, ${slots[i].toISOString()})
        ON CONFLICT (url) DO NOTHING`;
    }

    const report = {
      day,
      found: candidates.length,
      chosen: chosen.length,
      planned: planned.length,
      rejected: outcomes.filter((o) => o.reason).map((o) => ({ url: o.candidate.url, reason: o.reason })),
      failedSources: failed,
    };
    await sql`UPDATE flash_runs SET finished_at = now(), report = ${JSON.stringify(report)}::jsonb WHERE day = ${day}`;
    return report;
  } catch (e) {
    // Uvolnit den, ať to záložní běh zkusí znovu.
    await sql`DELETE FROM flash_runs WHERE day = ${day}`;
    throw e;
  }
}
