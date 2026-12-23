import type { Locale } from "@/lib/i18n";

export const FLASH_T = {
  cs: {
    title: "Flash: krátké zprávy o AI a nástrojích",
    description: "Krátké zprávy o AI a nástrojích pro práci během celého dne. Dvě tři věty a odkaz na původní zdroj.",
    eyebrow: "Během dne, od 7 do 21 hodin",
    heading: "Flash",
    lead: "Co je nového v AI a nástrojích, se kterými pracujete. Dvě tři věty a odkaz na zdroj.",
    notice:
      "Zprávy vybírá, píše a proti zdroji kontroluje AI. Žádný člověk je před vydáním nečte, proto si důležité věci ověřte v odkazu.",
    report: "Našli jste chybu? Napište mi.",
    rss: "Odebírat Flash přes RSS",
    empty: "První zprávy se tu objeví po nejbližším ranním běhu.",
    archive: "Starší dny",
    back: "Všechny zprávy",
    dayTitle: (d: string) => `Flash ${d}: zprávy o AI a nástrojích`,
    all: "Všechny krátké zprávy",
    homeTitle: "Co je nového v AI",
  },
  en: {
    title: "Flash: short news on AI and work tools",
    description: "Short news on AI and work tools throughout the day. Two or three sentences and a link to the original source.",
    eyebrow: "Through the day, 7 am to 9 pm Prague time",
    heading: "Flash",
    lead: "What is new in AI and the tools you work with. Two or three sentences and a link to the source.",
    notice:
      "AI selects, writes and checks these items against the source. No human reads them before publication, so verify anything important in the link.",
    report: "Found a mistake? Write to me.",
    rss: "",
    empty: "The first items will appear after the next morning run.",
    archive: "Earlier days",
    back: "All items",
    dayTitle: (d: string) => `Flash ${d}: news on AI and work tools`,
    all: "All short news",
    homeTitle: "What is new in AI",
  },
} satisfies Record<Locale, unknown>;

/** „středa 23. 12. 2026“ / „Wednesday 23 December 2026“ */
export function flashDayLabel(day: string, locale: Locale): string {
  const [y, m, d] = day.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  if (locale === "en") {
    return at.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }
  const names = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];
  return `${names[at.getUTCDay()]} ${d}. ${m}. ${y}`;
}
