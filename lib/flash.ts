import { neon } from "@neondatabase/serverless";
import type { Locale } from "@/lib/i18n";

/**
 * Rubrika Flash: krátké zprávy s odkazem na zdroj, uložené v databázi Neon.
 *
 * Nejsou v content/ jako ostatní obsah, protože vznikají denně bez pull requestu
 * a bez nového nasazení (lib/flash-run.ts). Každá má čas vydání `publish_at`;
 * dokud nenastane, web ji neukáže. Stránky se obnovují samy (revalidate).
 */
export type FlashItem = {
  id: number;
  topic: string;
  title: string;
  text: string;
  url: string;
  source: string;
  /** Kdy vyšel originál. */
  sourceAt: Date;
  publishAt: Date;
};

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormat = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", hour: "numeric", minute: "2-digit" });

export const flashDay = (at: Date) => dayFormat.format(at);
export const flashTime = (at: Date) => timeFormat.format(at);

export function flashSql() {
  const url = process.env.DATABASE_URL;
  return url ? neon(url) : null;
}

/** Tabulky si zakládá první běh sám, takže není potřeba žádný ruční krok v databázi. */
export async function ensureTables(sql: NonNullable<ReturnType<typeof flashSql>>) {
  await sql`CREATE TABLE IF NOT EXISTS flash (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    url text NOT NULL UNIQUE,
    source text NOT NULL,
    topic text NOT NULL,
    title_cs text NOT NULL,
    text_cs text NOT NULL,
    title_en text NOT NULL,
    text_en text NOT NULL,
    source_at timestamptz NOT NULL,
    publish_at timestamptz NOT NULL,
    hidden boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS flash_publish_at ON flash (publish_at DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS flash_runs (
    day text PRIMARY KEY,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    report jsonb
  )`;
}

/**
 * Čtení pro web. Bez databáze, bez tabulky a při buildu vrací prázdno. Jiná
 * chyba se vyhodí: Next pak nechá na místě poslední povedenou verzi stránky
 * místo toho, aby ji přepsal prázdnou.
 */
async function read<T>(query: (sql: NonNullable<ReturnType<typeof flashSql>>, now: string) => Promise<unknown>): Promise<T[]> {
  const sql = flashSql();
  if (!sql) return [];
  try {
    // Čas jde do dotazu jako parametr, takže se odpověď nikdy nevezme ze staré cache.
    return (await query(sql, new Date().toISOString())) as T[];
  } catch (e) {
    const missingTable = (e as { code?: string }).code === "42P01";
    if (missingTable || process.env.NEXT_PHASE === "phase-production-build") {
      if (!missingTable) console.error("Flash: databáze při buildu neodpověděla:", e);
      return [];
    }
    throw e;
  }
}

type Row = Record<"id" | "topic" | "title" | "text" | "url" | "source" | "source_at" | "publish_at", string>;

const toItem = (r: Row): FlashItem => ({
  id: Number(r.id),
  topic: r.topic,
  title: r.title,
  text: r.text,
  url: r.url,
  source: r.source,
  sourceAt: new Date(r.source_at),
  publishAt: new Date(r.publish_at),
});

export async function latestFlashes(locale: Locale, limit: number): Promise<FlashItem[]> {
  const rows = await read<Row>((sql, now) =>
    locale === "en"
      ? sql`SELECT id, topic, title_en AS title, text_en AS text, url, source, source_at, publish_at
            FROM flash WHERE publish_at <= ${now} AND NOT hidden ORDER BY publish_at DESC LIMIT ${limit}`
      : sql`SELECT id, topic, title_cs AS title, text_cs AS text, url, source, source_at, publish_at
            FROM flash WHERE publish_at <= ${now} AND NOT hidden ORDER BY publish_at DESC LIMIT ${limit}`,
  );
  return rows.map(toItem);
}

export async function flashesOn(day: string, locale: Locale): Promise<FlashItem[]> {
  const rows = await read<Row & { title_en: string; text_en: string }>(
    (sql, now) => sql`SELECT id, topic, title_cs AS title, text_cs AS text, title_en, text_en, url, source, source_at, publish_at
      FROM flash WHERE publish_at <= ${now} AND NOT hidden
        AND to_char(publish_at AT TIME ZONE 'Europe/Prague', 'YYYY-MM-DD') = ${day}
      ORDER BY publish_at DESC`,
  );
  return rows.map((r) => toItem(locale === "en" ? { ...r, title: r.title_en, text: r.text_en } : r));
}

/** Dny, ve kterých něco vyšlo, od nejnovějšího. */
export async function flashDays(): Promise<string[]> {
  const rows = await read<{ day: string }>(
    (sql, now) => sql`SELECT DISTINCT to_char(publish_at AT TIME ZONE 'Europe/Prague', 'YYYY-MM-DD') AS day
      FROM flash WHERE publish_at <= ${now} AND NOT hidden ORDER BY day DESC`,
  );
  return rows.map((r) => r.day);
}

/** Skupiny po dnech; položky už přicházejí od nejnovější. */
export function groupByDay(items: FlashItem[]): [string, FlashItem[]][] {
  const days = new Map<string, FlashItem[]>();
  for (const item of items) {
    const day = flashDay(item.publishAt);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days.entries()];
}
