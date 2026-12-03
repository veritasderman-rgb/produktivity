import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TipCard } from "@/components/TipCard";
import { JsonLd, breadcrumbJsonLd } from "@/components/JsonLd";
import { getThemePage, themeIds } from "@/lib/shelves";
import { isLocale, localePath, type Locale } from "@/lib/i18n";
import { ogImage } from "@/lib/og";

/* Tematická stránka — plná verze police z homepage. Nahoře kurátorský
   výběr („čím začít“), pod ním další návody, které k tématu najde hledání.
   Na rozdíl od /hledat?q=… má vlastní adresu, titulek a popis, takže ji
   vyhledávač může zaindexovat jako rozcestník k tématu. */

const T = {
  cs: {
    home: "Úvod",
    metaTitle: (title: string) => `${title}: návody a průvodci`,
    count: (n: number) => `${n} návodů k tématu`,
    picksTitle: "Čím začít",
    moreTitle: "Další k tématu",
    allTips: "Všechny návody",
    search: "Hledat v celé knihovně",
  },
  en: {
    home: "Home",
    metaTitle: (title: string) => `${title}: guides and how-tos`,
    count: (n: number) => `${n} guides on this topic`,
    picksTitle: "Where to start",
    moreTitle: "More on this topic",
    allTips: "All the tips",
    search: "Search the whole library",
  },
};

export function generateStaticParams() {
  return themeIds().map((id) => ({ id }));
}

export const dynamicParams = false;
export const revalidate = 3600; // nové návody se doplní bez deploye (fronta publikování)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  const t = T[locale] ?? T.cs;
  const theme = getThemePage(id, locale);
  if (!theme) return {};
  const csUrl = `https://www.produktivni.cz/temata/${id}`;
  const enUrl = `https://www.productive.tips/temata/${id}`;
  const title = t.metaTitle(theme.title);
  return {
    title,
    description: theme.lead,
    alternates: {
      canonical: locale === "en" ? enUrl : csUrl,
      languages: { cs: csUrl, en: enUrl, "x-default": csUrl },
    },
    openGraph: {
      title,
      description: theme.lead,
      images: [ogImage(theme.title, locale)],
    },
  };
}

export default async function ThemePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  const t = T[locale] ?? T.cs;
  const p = (path: string) => localePath(locale, path);
  const theme = getThemePage(id, locale);
  if (!theme) notFound();

  const gridClass = "mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
      <JsonLd
        data={breadcrumbJsonLd(locale, [
          { name: t.home, path: "/" },
          { name: theme.title, path: `/temata/${id}` },
        ])}
      />
      <p className="eyebrow mb-2 text-faint">{t.count(theme.picks.length + theme.more.length)}</p>
      <h1 className="display text-[clamp(30px,5vw,48px)]">{theme.title}</h1>
      <p className="mt-4 max-w-[58ch] text-[16px] leading-relaxed text-muted">{theme.lead}</p>

      <section className="mt-12">
        <h2 className="display text-[clamp(20px,3vw,26px)]">{t.picksTitle}</h2>
        <div className={gridClass}>
          {theme.picks.map((tip, i) => (
            <TipCard key={tip.slug} tip={tip} index={i + 1} locale={locale} />
          ))}
        </div>
      </section>

      {theme.more.length > 0 && (
        <section className="mt-14">
          <h2 className="display text-[clamp(20px,3vw,26px)]">{t.moreTitle}</h2>
          <div className={gridClass}>
            {theme.more.map((tip, i) => (
              <TipCard key={tip.slug} tip={tip} index={theme.picks.length + i + 1} locale={locale} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-12 flex flex-wrap gap-x-8 gap-y-2 text-[14px] font-bold">
        <Link href={p("/tipy")} className="draw-link">
          {t.allTips} →
        </Link>
        <Link href={p("/hledat")} className="draw-link">
          {t.search} →
        </Link>
      </p>
    </div>
  );
}
