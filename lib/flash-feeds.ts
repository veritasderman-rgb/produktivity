import type { FlashSource } from "@/lib/flash-sources";

/** Stahování zdrojů pro Flash: RSS/Atom, mapy webu a text článků. Bez AI a bez závislostí. */

const UA = "ProduktivniBot/1.0 (+https://www.produktivni.cz/flash)";
const TIMEOUT_MS = 20_000;
/** Delší text se zkrátí: Haiku má do 100 tisíc tokenů pětinovou cenu a jádro zprávy je nahoře. */
const MAX_ARTICLE_CHARS = 14_000;
/** Kratší text není článek, ale lišta se souhlasem, přihlášení nebo prázdná stránka. */
export const MIN_ARTICLE_CHARS = 500;
const PER_SOURCE = 12;

export type Candidate = {
  source: string;
  kind: "vendor" | "media";
  url: string;
  title: string;
  summary: string;
  /** Kdy vyšel originál (ISO). */
  sourceAt: string;
  /** Text stažený už při sběru (mapy webu), aby se nestahoval dvakrát. */
  article?: string;
};

async function get(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", bdquo: "„",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e: string) => {
    if (e[0] !== "#") return NAMED[e.toLowerCase()] ?? whole;
    const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

export function htmlToText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

/** Text článku: odstavce, titulky a seznamy bez navigace, skriptů a patičky. */
export function extractArticle(html: string): string {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, " ");
  const main = clean.match(/<(article|main)\b[\s\S]*<\/\1>/i)?.[0] ?? clean;
  const blocks = (h: string) =>
    [...h.matchAll(/<(p|h[1-4]|li|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => htmlToText(m[2])).filter(Boolean);
  let text = blocks(main).join("\n");
  if (text.length < MIN_ARTICLE_CHARS) text = blocks(clean).join("\n");
  // Starší šablony (Blogger) odstavce nemají, text je volně v <div>.
  if (text.length < MIN_ARTICLE_CHARS) text = htmlToText(main);
  return text.slice(0, MAX_ARTICLE_CHARS);
}

function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  if (!m) return "";
  return htmlToText(decodeEntities(m[1].replace(/<!\[CDATA\[|\]\]>/g, "")));
}

/** Adresa bez sledovacích parametrů; podle ní se poznává, že zpráva už vyšla. */
export function cleanUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    u.protocol = "https:";
    u.hash = "";
    for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/i.test(key)) u.searchParams.delete(key);
    return u.toString();
  } catch {
    return null;
  }
}

export function parseFeed(xml: string, source: FlashSource): Candidate[] {
  const out: Candidate[] = [];
  for (const [item] of xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    const link =
      item.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)/i)?.[1] ??
      item.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i)?.[1] ??
      (tag(item, "link") || item.match(/<link\b[^>]*href=["']([^"']+)/i)?.[1]);
    const url = link ? cleanUrl(decodeEntities(link)) : null;
    const title = tag(item, "title");
    const at = new Date(tag(item, "pubDate") || tag(item, "published") || tag(item, "dc:date") || tag(item, "updated"));
    // Bez data nejde poznat, že je zpráva čerstvá.
    if (!url || !title || Number.isNaN(at.getTime())) continue;
    const summary = (tag(item, "description") || tag(item, "summary") || tag(item, "content")).slice(0, 400);
    out.push({ source: source.name, kind: source.kind, url, title, summary, sourceAt: at.toISOString() });
  }
  return out;
}

const isFresh = (iso: string, since: Date, now: Date) => {
  const t = new Date(iso).getTime();
  return t >= since.getTime() && t <= now.getTime() + 3_600_000;
};

async function fromSitemap(xml: string, source: FlashSource, since: Date, now: Date): Promise<Candidate[]> {
  const urls = [...xml.matchAll(/<url>[\s\S]*?<\/url>/g)]
    .map(([u]) => ({ url: cleanUrl(tag(u, "loc")), mod: tag(u, "lastmod") }))
    .filter((u): u is { url: string; mod: string } => Boolean(u.url?.includes(source.match ?? "")) && isFresh(u.mod, since, now))
    .slice(0, PER_SOURCE);
  // `lastmod` se mění i při opravě starého článku, proto rozhoduje datum vydání ze stránky.
  const day = new Date(since.getTime() - 86_400_000);
  const pages = await Promise.allSettled(
    urls.map(async ({ url, mod }): Promise<Candidate | null> => {
      const html = await get(url);
      const published = html.match(/article:published_time"\s+content="([^"]+)"/)?.[1];
      const title = htmlToText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
      if (!published || !title || !isFresh(published, day, now)) return null;
      const article = extractArticle(html);
      return { source: source.name, kind: source.kind, url, title, summary: article.slice(0, 400), sourceAt: new Date(published.length > 10 && !/T00:00/.test(published) ? published : mod).toISOString(), article };
    }),
  );
  return pages.flatMap((p) => (p.status === "fulfilled" && p.value ? [p.value] : []));
}

/** Čerstvé položky ze všech zdrojů. Nefunkční zdroj běh nezastaví, jen se vypíše do hlášení. */
export async function collect(sources: FlashSource[], since: Date, now: Date) {
  const results = await Promise.allSettled(
    sources.map(async (s) => {
      const xml = await get(s.url);
      if (s.type === "sitemap") return fromSitemap(xml, s, since, now);
      const all = parseFeed(xml, s);
      if (all.length === 0) throw new Error("kanál je prázdný nebo nečitelný");
      return all.filter((c) => isFresh(c.sourceAt, since, now)).slice(0, PER_SOURCE);
    }),
  );
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "rejected") return void failed.push(`${sources[i].name}: ${(r.reason as Error).message}`);
    for (const c of r.value) {
      if (seen.has(c.url)) continue;
      seen.add(c.url);
      candidates.push(c);
    }
  });
  return { candidates, failed };
}

export async function fetchArticle(url: string): Promise<string> {
  return extractArticle(await get(url));
}
