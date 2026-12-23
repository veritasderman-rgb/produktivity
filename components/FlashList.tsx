import { flashDay, flashTime, type FlashItem } from "@/lib/flash";
import type { Locale } from "@/lib/i18n";

const SOURCE = { cs: "Zdroj", en: "Source" };

function shortDate(at: Date, locale: Locale): string {
  const [y, m, d] = flashDay(at).split("-").map(Number);
  if (locale === "cs") return `${d}. ${m}.`;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Proud krátkých zpráv. Datum u zdroje je den vydání originálu, čas vlevo je čas vydání u nás; `showDay` k němu přidá den, když seznam nemá nadpisy po dnech. */
export function FlashList({ items, locale, showDay = false }: { items: FlashItem[]; locale: Locale; showDay?: boolean }) {
  return (
    <ul>
      {items.map((f) => (
        <li key={f.id} id={`f${f.id}`} className="scroll-mt-24 border-b border-hairline py-5 sm:grid sm:grid-cols-[72px_1fr] sm:gap-4">
          <p className="eyebrow tabular mb-1 text-accent sm:mt-1">
            <time dateTime={f.publishAt.toISOString()}>
              {showDay && <span className="mr-2 sm:mr-0 sm:block">{shortDate(f.publishAt, locale)}</span>}
              {flashTime(f.publishAt)}
            </time>
          </p>
          <div>
            <p className="eyebrow mb-1 text-faint">{f.topic}</p>
            <h3 className="text-[17px] leading-snug font-bold">{f.title}</h3>
            <p className="mt-1.5 max-w-[68ch] text-[15px] leading-relaxed text-muted">{f.text}</p>
            <p className="mt-2 text-[13.5px]">
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="draw-link font-semibold">
                {SOURCE[locale]}: {f.source}, {shortDate(f.sourceAt, locale)}
              </a>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
