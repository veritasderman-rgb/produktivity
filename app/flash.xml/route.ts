import { flashDay, latestFlashes } from "@/lib/flash";

const SITE = "https://www.produktivni.cz";

const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// Samostatný kanál: v hlavním /rss.xml by krátké zprávy přehlušily tipy a články.
export const revalidate = 900;

export async function GET() {
  const items = (await latestFlashes("cs", 50))
    .map((f) => {
      const link = `${SITE}/flash/${flashDay(f.publishAt)}#f${f.id}`;
      return `    <item>
      <title>${esc(f.title)}</title>
      <link>${link}</link>
      <guid>${link}</guid>
      <pubDate>${f.publishAt.toUTCString()}</pubDate>
      <category>${esc(f.topic)}</category>
      <description>${esc(`${f.text} Zdroj: ${f.source}, ${f.url}`)}</description>
    </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Produktivní.cz Flash</title>
    <link>${SITE}/flash</link>
    <description>Krátké zprávy o AI a nástrojích pro práci, vždy s odkazem na zdroj.</description>
    <language>cs</language>
${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
