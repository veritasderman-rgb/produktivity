import type { Metadata } from "next";
import Link from "next/link";
import { FlashList } from "@/components/FlashList";
import { NewsletterForm } from "@/components/NewsletterForm";
import { flashDays, groupByDay, latestFlashes } from "@/lib/flash";
import { FLASH_T, flashDayLabel } from "@/lib/flash-texts";
import { isLocale, localePath, type Locale } from "@/lib/i18n";
import { ogImage } from "@/lib/og";

// Zprávy vycházejí po hodině nebo půlhodině (publish_at), stránka si je dotáhne sama.
export const revalidate = 900;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  const t = FLASH_T[locale];
  const csUrl = "https://www.produktivni.cz/flash";
  const enUrl = "https://www.productive.tips/flash";
  return {
    title: t.title,
    description: t.description,
    alternates: {
      canonical: locale === "en" ? enUrl : csUrl,
      languages: { cs: csUrl, en: enUrl, "x-default": csUrl },
    },
    openGraph: { title: t.title, description: t.description, images: [ogImage(t.heading, locale)] },
  };
}

export default async function FlashPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  const t = FLASH_T[locale];
  const p = (path: string) => localePath(locale, path);
  const [items, days] = await Promise.all([latestFlashes(locale, 40), flashDays()]);

  return (
    <div className="mx-auto max-w-4xl px-6 py-14">
      <p className="eyebrow mb-2 text-faint">{t.eyebrow}</p>
      <h1 className="display text-[clamp(30px,5vw,48px)]">{t.heading}</h1>
      <p className="mt-4 max-w-[62ch] text-[16px] leading-relaxed text-muted">{t.lead}</p>
      <p className="mt-4 max-w-[68ch] border-l-2 border-accent pl-4 text-[14px] leading-relaxed text-muted">
        {t.notice}{" "}
        <a href="mailto:josef@josefpavlovic.cz?subject=Flash" className="draw-link font-semibold">{t.report}</a>
      </p>
      {t.rss && (
        <p className="mt-4 text-[14px]">
          <a href="/flash.xml" className="draw-link font-semibold">{t.rss}</a>
        </p>
      )}

      {items.length === 0 && <p className="mt-10 text-[15px] text-muted">{t.empty}</p>}
      {groupByDay(items).map(([day, list]) => (
        <section key={day} className="mt-10 border-t-2 border-hairline-strong pt-5">
          <h2 className="eyebrow text-accent">
            <Link href={p(`/flash/${day}`)} className="draw-link">
              <time dateTime={day}>{flashDayLabel(day, locale)}</time>
            </Link>
          </h2>
          <FlashList items={list} locale={locale} />
        </section>
      ))}

      {days.length > 0 && (
        <details className="mt-10">
          <summary className="cursor-pointer text-[14px] font-semibold">{t.archive}</summary>
          <ul className="mt-3 columns-2 text-[14.5px] sm:columns-3">
            {days.map((day) => (
              <li key={day} className="py-1">
                <Link href={p(`/flash/${day}`)} className="draw-link">{flashDayLabel(day, locale)}</Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-16 max-w-xl">
        <NewsletterForm source="flash" locale={locale} />
      </div>
    </div>
  );
}
