import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlashList } from "@/components/FlashList";
import { DAY_RE, flashesOn } from "@/lib/flash";
import { FLASH_T, flashDayLabel } from "@/lib/flash-texts";
import { isLocale, localePath, type Locale } from "@/lib/i18n";
import { ogImage } from "@/lib/og";

// Jedna stránka na den: samostatné adresy pro dvě věty by byly slabý obsah.
export const revalidate = 900;

export function generateStaticParams() {
  return []; // dny se vykreslí při první návštěvě
}

type Params = { params: Promise<{ locale: string; den: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, den } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  if (!DAY_RE.test(den)) return {};
  const t = FLASH_T[locale];
  const title = t.dayTitle(flashDayLabel(den, locale));
  const csUrl = `https://www.produktivni.cz/flash/${den}`;
  const enUrl = `https://www.productive.tips/flash/${den}`;
  return {
    title,
    description: t.description,
    alternates: {
      canonical: locale === "en" ? enUrl : csUrl,
      languages: { cs: csUrl, en: enUrl, "x-default": csUrl },
    },
    openGraph: { title, description: t.description, images: [ogImage(t.heading, locale)] },
  };
}

export default async function FlashDayPage({ params }: Params) {
  const { locale: raw, den } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  const items = DAY_RE.test(den) ? await flashesOn(den, locale) : [];
  if (items.length === 0) notFound();
  const t = FLASH_T[locale];

  return (
    <div className="mx-auto max-w-4xl px-6 py-14">
      <p className="eyebrow mb-2 text-faint">
        <Link href={localePath(locale, "/flash")} className="hover:underline">← {t.back}</Link>
      </p>
      <h1 className="display text-[clamp(26px,4vw,38px)]">{t.dayTitle(flashDayLabel(den, locale))}</h1>
      <p className="mt-4 max-w-[68ch] border-l-2 border-accent pl-4 text-[14px] leading-relaxed text-muted">{t.notice}</p>
      <section className="mt-8 border-t-2 border-hairline-strong">
        <h2 className="sr-only">{t.heading}</h2>
        <FlashList items={items} locale={locale} />
      </section>
    </div>
  );
}
