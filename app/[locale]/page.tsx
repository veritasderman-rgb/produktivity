import type { Metadata } from "next";
import Link from "next/link";
import { countGuides, getAllTips } from "@/lib/tips";
import { getAllChapters } from "@/lib/chapters";
import { getAllPrompts } from "@/lib/prompts";
import { audienceHref, audiences, formatTipCount, tipsForAudience } from "@/lib/audiences";
import { getShelves } from "@/lib/shelves";
import { formatDuration, formatStepCount, getPaths } from "@/lib/paths";
import { NewsletterForm } from "@/components/NewsletterForm";
import { NewsletterPopup } from "@/components/NewsletterPopup";
import { Reveal } from "@/components/Reveal";
import { tipOfTheDay } from "@/lib/related";
import { formatCount, getDict, isLocale, localePath, type Locale } from "@/lib/i18n";
import { ogImage } from "@/lib/og";
import { FlashList } from "@/components/FlashList";
import { latestFlashes } from "@/lib/flash";
import { FLASH_T } from "@/lib/flash-texts";

/** Dva vchody pod hero: čtenář, který se chce učit sám, a firma nebo úřad, který chce školení. */
const DOORS: Record<Locale, { eyebrow: string; title: string; text: string; strong: boolean; links: { label: string; href: string }[] }[]> = {
  cs: [
    {
      eyebrow: "Pro jednotlivce",
      title: "Naučte se to sami",
      text: "Příručka, tipy, prompty a návody na AI agenty. Zdarma, česky a každý týden něco nového.",
      strong: false,
      links: [
        { label: "Příručka", href: "/prirucka" },
        { label: "Tipy", href: "/tipy" },
        { label: "AI agenti", href: "/agenti" },
      ],
    },
    {
      eyebrow: "Pro týmy a úřady",
      title: "Naučím to váš tým",
      text: "Workshopy na vaší vlastní agendě. Pro firmy produktivita a AI, pro zastupitelstva a úřady práce s AI a veřejnými daty.",
      strong: true,
      links: [
        { label: "Školení pro firmy", href: "/skoleni" },
        { label: "Školení pro obce a úřady", href: "/skoleni/obce" },
      ],
    },
  ],
  en: [
    {
      eyebrow: "For individuals",
      title: "Learn it yourself",
      text: "A handbook, tips, prompts and guides to AI agents. Free, practical and updated every week.",
      strong: false,
      links: [
        { label: "Handbook", href: "/prirucka" },
        { label: "Tips", href: "/tipy" },
        { label: "AI agents", href: "/agenti" },
      ],
    },
    {
      eyebrow: "For teams",
      title: "I will teach your team",
      text: "Hands-on workshops built around your own work: productivity and AI tools, set up and tried on everyone's own computer.",
      strong: true,
      links: [{ label: "Corporate training", href: "/skoleni" }],
    },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : "cs";
  const dict = getDict(locale);
  const csUrl = "https://www.produktivni.cz";
  const enUrl = "https://www.productive.tips";
  return {
    // absolute: šablona z layoutu („%s · značka“) by značku přidala podruhé.
    title: { absolute: dict.homeTitle },
    alternates: {
      canonical: locale === "en" ? enUrl : csUrl,
      languages: { cs: csUrl, en: enUrl, "x-default": csUrl },
    },
    openGraph: {
      title: dict.homeTitle,
      description: dict.siteDescription,
      images: [ogImage(dict.siteTitle, locale)],
    },
  };
}

export const revalidate = 900; // zprávy Flash vycházejí po hodině, tip dne se mění denně

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cs";
  const t = getDict(locale).home;
  const p = (path: string) => localePath(locale, path);
  const flashes = await latestFlashes(locale, 5);

  // Živá čísla — všechno se počítá za běhu buildu, nic není napsané natvrdo.
  const tips = getAllTips(locale);
  const guides = countGuides(locale);
  const chapters = getAllChapters(locale);
  const series = new Set(chapters.map((c) => c.section)).size;
  const prompts = getAllPrompts(locale).length;

  const stats = [
    { label: t.statsTips, value: formatCount(tips.length), href: "/tipy" },
    { label: t.statsGuides, value: formatCount(guides), href: "/tipy?typ=pruvodce" },
    { label: t.statsChapters, value: formatCount(chapters.length), href: "/prirucka" },
    { label: t.statsPrompts, value: formatCount(prompts), href: "/prompty" },
  ];

  const professions = audiences.map((audience) => ({
    key: audience.id,
    href: audienceHref(audience, locale),
    title: audience.name[locale],
    meta: formatTipCount(tipsForAudience(audience.id, locale).length, locale),
  }));

  const shelves = getShelves(locale);
  const learningPaths = getPaths(locale);
  const latest = tips.slice(0, 4);
  const daily = tips.length > 0 ? tipOfTheDay(tips) : null;

  const tipMeta = (isGuide: boolean, minutes: number) =>
    isGuide ? t.shelfGuide : `${minutes} ${t.minShort}`;

  return (
    <>
      {/* Hero + hledání + živá čísla */}
      <section className="border-b border-hairline">
        <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14 sm:py-16">
          <h1 className="display display-hero text-[clamp(34px,6vw,58px)]">
            {/* Řádek s klíčovými slovy je součást H1: samotný slogan neříká,
                o čem web je — ani člověku, ani vyhledávači. */}
            <span className="eyebrow mb-3 block text-accent">{t.heroKicker}</span>
            {/* Nadpis je pevný: střídání znění při každé návštěvě mátlo vyhledávače,
                které pod jednou adresou viděly pokaždé jiné H1. */}
            {t.heroClaims[0].a}
            <span className="text-accent">{t.heroClaims[0].accent}</span>
            {t.heroClaims[0].b}
          </h1>
          {/* Živá čísla jsou přímo ve větě a každé vede do své části knihovny. */}
          <p className="mt-5 max-w-[62ch] text-[17px] leading-relaxed text-muted">
            {t.leadPre}
            {stats.map((s, i) => (
              <span key={s.label}>
                {i > 0 && (i === stats.length - 1 ? t.leadAnd : ", ")}
                <Link href={p(s.href)} className="draw-link tabular font-bold text-ink sm:whitespace-nowrap">
                  {s.value} {s.label}
                </Link>
              </span>
            ))}
            {t.leadPost}
          </p>

          <form
            action={p("/hledat")}
            method="get"
            role="search"
            className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="home-search" className="sr-only">
              {t.searchLabel}
            </label>
            <input
              id="home-search"
              type="search"
              name="q"
              autoComplete="off"
              placeholder={t.searchPlaceholder}
              className="min-w-0 flex-1 border-[1.5px] border-hairline-strong bg-card px-5 py-4 text-[16px] outline-offset-[-2px]"
            />
            <button
              type="submit"
              className="flex-none border-[1.5px] border-ink bg-ink px-7 py-4 text-[15.5px] font-bold text-paper transition-colors hover:border-accent hover:bg-accent hover:text-accent-ink"
            >
              {t.searchSubmit}
            </button>
          </form>

          {/* Rychlé vstupy: nejčastější úlohy na jedno kliknutí, bez psaní.
              Poslední je vstup podle času místo tématu. */}
          <nav aria-label={t.quickLabel} className="mt-5 flex max-w-2xl flex-wrap items-center gap-2">
            <span className="eyebrow mr-1 text-faint">{t.quickLabel}</span>
            {t.quick.map((item) => (
              <Link
                key={item.label}
                href={p(item.href ?? `/hledat?q=${encodeURIComponent(item.q ?? item.label)}`)}
                className="chip"
              >
                {item.label}
              </Link>
            ))}
            <Link href={p("/deset-minut")} className="chip">
              {t.tenMinutes}
            </Link>
          </nav>
        </div>
      </section>

      {/* Dvě cesty: učit se sám, nebo školení pro tým či úřad */}
      <section className="border-b border-hairline">
        <div className="mx-auto grid max-w-[var(--page-max)] gap-5 px-[var(--page-pad)] py-12 md:grid-cols-2">
          {DOORS[locale].map((door) => (
            <div
              key={door.title}
              className={`flex flex-col bg-card p-7 ${door.strong ? "border-2 border-ink" : "border border-hairline-strong"}`}
            >
              <p className="eyebrow text-faint">{door.eyebrow}</p>
              <h2 className="display mt-2 text-[clamp(22px,3vw,30px)]">{door.title}</h2>
              <p className="mt-3 max-w-[48ch] grow text-[15.5px] leading-relaxed text-muted">{door.text}</p>
              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
                {door.links.map((l) => (
                  <li key={l.href}>
                    <Link href={p(l.href)} className="draw-link text-[15px] font-bold text-ink">
                      {l.label} →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Flash: posledních pět krátkých zpráv. Dokud žádná nevyšla, blok tu není. */}
      {flashes.length > 0 && (
        <section className="border-b border-hairline">
          <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
            <p className="eyebrow mb-2 text-accent">Flash</p>
            <h2 className="display text-[clamp(24px,3.6vw,34px)]">{FLASH_T[locale].homeTitle}</h2>
            <div className="mt-4 border-t border-hairline">
              <FlashList items={flashes} locale={locale} showDay />
            </div>
            <Link href={p("/flash")} className="draw-link mt-6 inline-block text-[14px] font-bold">
              {FLASH_T[locale].all}
            </Link>
          </div>
        </section>
      )}

      {/* Profesní dlaždice */}
      <section className="border-b border-hairline bg-surface">
        <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
          <Reveal>
            <p className="eyebrow text-faint">{t.audienceEyebrow}</p>
            <h2 className="display mt-2 text-[clamp(22px,3.4vw,30px)]">{t.audienceTitle}</h2>
            <p className="mt-3 max-w-[58ch] text-[15.5px] leading-relaxed text-muted">
              {t.audienceLead}
            </p>
          </Reveal>
          <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {professions.map((profession) => (
              <li key={profession.key}>
                <Link
                  href={profession.href}
                  className="linkblock h-full border border-hairline bg-card p-5 transition-colors hover:border-hairline-strong"
                >
                  <span className="block text-[17px] leading-tight font-bold tracking-[-0.01em]">
                    <span className="draw-link">{profession.title}</span>
                  </span>
                  <span className="eyebrow tabular mt-3 block text-faint">{profession.meta}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[14px] leading-relaxed text-muted">
            {t.audienceNotSure}{" "}
            <Link href={p("/tipy")} className="draw-link font-bold text-ink">
              {t.audienceNotSureMeta(tips.length)}
            </Link>
            . {t.startPre}{" "}
            <Link href={p("/start")} className="draw-link font-bold text-ink">
              {t.startLink}
            </Link>
            {t.startPost}
          </p>
        </div>
      </section>

      {/* Nejnovější + tip dne — hned pod rozcestníkem, ať vracející se čtenář
          nemusí kvůli novinkám proscrollovat celou stránku. */}
      {latest.length > 0 && (
        <section className="border-b border-hairline">
          <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-12">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
              <div>
                <p className="eyebrow text-faint">{t.latestEyebrow}</p>
                <h2 className="display mt-2 text-[clamp(20px,3vw,26px)]">{t.latestTitle}</h2>
              </div>
              <Link href={p("/tipy")} className="draw-link text-[14px] font-bold">
                {t.latestAll(tips.length)}
              </Link>
            </div>
            <ul className="mt-6 border-t border-hairline">
              {latest.map((tip) => (
                <li
                  key={tip.slug}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline py-3.5"
                >
                  <Link
                    href={p(`/tipy/${tip.slug}`)}
                    className="draw-link min-w-0 text-[15.5px] font-bold"
                  >
                    {tip.title}
                  </Link>
                  <span className="eyebrow flex-none text-faint">
                    {tipMeta(tip.isGuide, tip.minutes)}
                  </span>
                </li>
              ))}
            </ul>
            {daily && (
              <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[14.5px]">
                <span className="eyebrow flex-none text-faint">{t.dailyLabel}</span>
                <Link href={p(`/tipy/${daily.slug}`)} className="draw-link min-w-0 font-bold">
                  {daily.title}
                </Link>
              </p>
            )}
          </div>
        </section>
      )}

      {/* Cesty — přirozený druhý krok po „kdo jste“ */}
      {learningPaths.length > 0 && (
        <section className="border-b border-hairline">
          <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div>
                <p className="eyebrow text-faint">{t.pathsEyebrow}</p>
                <h2 className="display mt-2 text-[clamp(22px,3.4vw,30px)]">{t.pathsTitle}</h2>
                <p className="mt-3 max-w-[58ch] text-[15.5px] leading-relaxed text-muted">
                  {t.pathsLead}
                </p>
              </div>
              <Link href={p("/cesty")} className="draw-link text-[14px] font-bold">
                {t.pathsAll}
              </Link>
            </div>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {learningPaths.map((path) => (
                <li key={path.id}>
                  <Link
                    href={path.href}
                    className="linkblock h-full border border-hairline bg-card p-5 transition-colors hover:border-hairline-strong"
                  >
                    <span className="eyebrow tabular block text-faint">
                      {formatStepCount(path.stepCount, locale)} ·{" "}
                      {formatDuration(path.totalMinutes)}
                    </span>
                    <span className="mt-2.5 block text-[17px] leading-tight font-bold tracking-[-0.01em]">
                      <span className="draw-link">{path.title}</span>
                    </span>
                    <span className="mt-2.5 block text-[13.5px] leading-relaxed text-muted">
                      {path.forWhom}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Tematické police */}
      {shelves.length > 0 && (
        <section className="border-b border-hairline">
          <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
            <Reveal>
              <p className="eyebrow text-faint">{t.shelvesEyebrow}</p>
              <h2 className="display mt-2 text-[clamp(22px,3.4vw,30px)]">{t.shelvesTitle}</h2>
              <p className="mt-3 max-w-[58ch] text-[15.5px] leading-relaxed text-muted">
                {t.shelvesLead}
              </p>
            </Reveal>
            <div className="mt-8 border-t border-hairline">
              {shelves.map((shelf) => (
                <div
                  key={shelf.id}
                  className="grid gap-5 border-b border-hairline py-8 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:gap-10"
                >
                  <div>
                    <p className="eyebrow text-faint">{shelf.eyebrow}</p>
                    <h3 className="display mt-2 text-[20px]">{shelf.title}</h3>
                    <p className="mt-2.5 font-serif text-[14.5px] leading-[1.6] text-muted">
                      {shelf.lead}
                    </p>
                    <Link
                      href={shelf.href}
                      className="draw-link mt-4 inline-block text-[13.5px] font-bold"
                    >
                      {shelf.linkLabel}
                    </Link>
                  </div>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {shelf.tips.map((tip, i) => (
                      // Na mobilu jen dva návody na polici — čtyři z každé
                      // dělaly ze sekce třetinu délky stránky. Zbytek je za odkazem.
                      <li key={tip.slug} className={i >= 2 ? "max-sm:hidden" : undefined}>
                        <Link
                          href={p(`/tipy/${tip.slug}`)}
                          className="linkblock h-full border border-hairline bg-card p-4 transition-colors hover:border-hairline-strong"
                        >
                          <span className="block text-[15px] leading-[1.35] font-bold">
                            <span className="draw-link">{tip.title}</span>
                          </span>
                          <span className="eyebrow mt-2.5 block text-faint">
                            {tipMeta(tip.isGuide, tip.minutes)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Interaktivní nástroje */}
      <section className="border-b border-hairline bg-surface">
        <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div>
              <p className="eyebrow text-faint">{t.toolsEyebrow}</p>
              <h2 className="display mt-2 text-[clamp(22px,3.4vw,30px)]">{t.toolsTitle}</h2>
              <p className="mt-3 max-w-[58ch] text-[15.5px] leading-relaxed text-muted">
                {t.toolsLead}
              </p>
            </div>
            <Link href={p("/nastroje")} className="draw-link text-[14px] font-bold">
              {t.toolsAll}
            </Link>
          </div>
          <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {t.tools.map((tool) => (
              <li key={tool.href}>
                <Link
                  href={p(tool.href)}
                  className="linkblock h-full border border-hairline bg-card p-5 transition-colors hover:border-hairline-strong"
                >
                  <span className="eyebrow block text-faint">{tool.meta}</span>
                  <span className="mt-2.5 block text-[16px] leading-tight font-bold tracking-[-0.01em]">
                    <span className="draw-link">{tool.label}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* E-mailový kurz */}
      <section className="border-b border-hairline">
        <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-14">
          <Reveal>
            <div className="border-[1.5px] border-hairline-strong bg-card p-7 shadow-[0_4px_0_var(--key-shadow)] sm:p-9">
              <p className="eyebrow mb-2 text-accent">{t.kurzEyebrow}</p>
              <h2 className="display text-[clamp(24px,3.6vw,34px)]">{t.kurzTitle}</h2>
              <p className="mt-3 max-w-[58ch] text-[15.5px] leading-relaxed text-muted">{t.kurzDesc}</p>
              <ol className="mt-6 flex flex-wrap gap-2">
                {t.kurzDays.map((d, i) => (
                  <li key={d} className="flex items-center gap-2 border border-hairline bg-surface px-3 py-1.5 text-[12.5px] font-semibold">
                    <span className="eyebrow text-faint">{i + 1}</span>
                    {d}
                  </li>
                ))}
              </ol>
              <div className="mt-7 flex flex-wrap items-center gap-5">
                <Link
                  href={p("/kurz")}
                  className="bg-ink px-6 py-3 text-[14px] font-bold text-paper no-underline transition-colors hover:bg-accent hover:text-accent-ink"
                >
                  {t.kurzCta}
                </Link>
                <Link href={p("/newsletter/ukazka")} className="draw-link text-[14px] font-bold">
                  {t.kurzSample}
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Příručka */}
      <section className="border-b border-hairline">
        <div className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)]">
          <Reveal>
            <Link href={p("/prirucka")} className="linkblock py-14">
              <p className="eyebrow mb-2 text-faint">{t.handbookEyebrow}</p>
              <h2 className="display text-[clamp(22px,3vw,28px)]">{t.handbookTitle}</h2>
              <p className="prose-a mt-4 max-w-2xl text-[15.5px]">{t.handbookDesc}</p>
              <p className="eyebrow tabular mt-4 text-faint">
                {t.handbookMeta(chapters.length, series)}
              </p>
              <span className="draw-link mt-5 inline-block text-[14px] font-bold">
                {t.handbookCta}
              </span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-16">
        <Reveal>
          <div className="max-w-xl">
            <p className="eyebrow mb-2 text-faint">{t.newsletterEyebrow}</p>
            <h2 className="display text-[clamp(22px,3vw,28px)]">{t.newsletterTitle}</h2>
            <p className="prose-a mt-4 mb-6 text-[15.5px]">
              {t.newsletterDescA}
              <strong>{t.newsletterDescStrong}</strong>
              {t.newsletterDescB}
            </p>
            <NewsletterForm source="homepage" locale={locale} />
          </div>
        </Reveal>
      </section>
      <NewsletterPopup locale={locale} />
    </>
  );
}
