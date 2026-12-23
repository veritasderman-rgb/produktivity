/**
 * Zdroje rubriky Flash (lib/flash-run.ts).
 *
 * Kritérium pro zařazení: kanál jde číst strojově a článek se dá otevřít celý,
 * protože bez přečteného originálu zpráva nevyjde. Weby, které roboty odmítají
 * (např. Živě.cz vrací 403), sem nepatří.
 *
 * `kind`: „vendor“ je původce zprávy (výrobce, úřad), „media“ redakce. Když
 * o stejné věci píše oba druhy, výběr má dát přednost původci.
 */
export type FlashSource = {
  name: string;
  url: string;
  kind: "vendor" | "media";
  /** „feed“ = RSS/Atom, „sitemap“ = mapa webu bez RSS (jen adresy obsahující `match`). */
  type: "feed" | "sitemap";
  match?: string;
};

export const FLASH_SOURCES: FlashSource[] = [
  { name: "OpenAI", url: "https://openai.com/news/rss.xml", kind: "vendor", type: "feed" },
  { name: "Anthropic", url: "https://www.anthropic.com/sitemap.xml", kind: "vendor", type: "sitemap", match: "/news/" },
  { name: "Google", url: "https://blog.google/technology/ai/rss/", kind: "vendor", type: "feed" },
  { name: "Google Gemini", url: "https://blog.google/products/gemini/rss/", kind: "vendor", type: "feed" },
  { name: "Google Chrome", url: "https://blog.google/products/chrome/rss/", kind: "vendor", type: "feed" },
  { name: "Google Workspace", url: "https://workspaceupdates.googleblog.com/atom.xml", kind: "vendor", type: "feed" },
  { name: "Microsoft", url: "https://blogs.microsoft.com/feed/", kind: "vendor", type: "feed" },
  { name: "Microsoft 365", url: "https://www.microsoft.com/en-us/microsoft-365/blog/feed", kind: "vendor", type: "feed" },
  { name: "Windows", url: "https://blogs.windows.com/windowsexperience/feed/", kind: "vendor", type: "feed" },
  { name: "Mistral", url: "https://mistral.ai/rss.xml", kind: "vendor", type: "feed" },
  { name: "Proton", url: "https://proton.me/blog/feed", kind: "vendor", type: "feed" },
  { name: "Zapier", url: "https://zapier.com/blog/feeds/latest/", kind: "vendor", type: "feed" },
  { name: "Evropská komise", url: "https://digital-strategy.ec.europa.eu/en/rss.xml", kind: "vendor", type: "feed" },
  { name: "The Verge", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", kind: "media", type: "feed" },
  { name: "Ars Technica", url: "https://arstechnica.com/ai/feed/", kind: "media", type: "feed" },
  { name: "MIT Technology Review", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed", kind: "media", type: "feed" },
  { name: "Engadget", url: "https://www.engadget.com/rss.xml", kind: "media", type: "feed" },
  { name: "9to5Google", url: "https://9to5google.com/feed/", kind: "media", type: "feed" },
  { name: "The Guardian", url: "https://www.theguardian.com/technology/artificialintelligenceai/rss", kind: "media", type: "feed" },
  { name: "Lupa.cz", url: "https://www.lupa.cz/rss/clanky/", kind: "media", type: "feed" },
];
