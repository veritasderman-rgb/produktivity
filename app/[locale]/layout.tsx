import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { notFound } from "next/navigation";
import { Schibsted_Grotesk, Lora, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { BookmarkLink } from "@/components/BookmarkLink";
import { CookieConsent, CookieSettingsLink } from "@/components/CookieConsent";
import { Keycap } from "@/components/Keycap";
import { LangSwitch } from "@/components/LangSwitch";
import { MobileMenu } from "@/components/MobileMenu";
import { NavAi } from "@/components/NavAi";
import { NewsletterForm } from "@/components/NewsletterForm";
import { SearchOverlay, SearchTrigger, type SearchIndexItem } from "@/components/SearchOverlay";
import { getAllAgentMetas } from "@/lib/agents";
import { audienceBase, audienceHref, audiences } from "@/lib/audiences";
import { getAllChapters } from "@/lib/chapters";
import { getAllInterviews, interviewTitle } from "@/lib/interviews";
import { getAllNews } from "@/lib/news";
import { getAllTips } from "@/lib/tips";
import { CONSENT_KEY } from "@/lib/consent";
import { getDict, isLocale, localePath, type Locale } from "@/lib/i18n";
import { JsonLd, websiteJsonLd } from "@/components/JsonLd";
import "../globals.css";

const schibsted = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  variable: "--font-schibsted",
});

const lora = Lora({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  variable: "--font-lora",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-jbmono",
});

/** Měřicí kód Google Analytics. Přebitelný proměnnou prostředí, ať jde vypnout bez zásahu do kódu. */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "G-6GPVS7CRY6";

/**
 * Výchozí stav Google Consent Mode v2. Musí proběhnout dřív, než GA dostane
 * `config` — jinak by měřila bez souhlasu. Je idempotentní (hlídá si
 * window.__gaConsentDefault), takže může být na stránce víckrát.
 */
const GA_CONSENT_DEFAULT = `window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function gtag(){window.dataLayer.push(arguments);};
if (!window.__gaConsentDefault) {
  window.__gaConsentDefault = true;
  var granted = false;
  try { granted = localStorage.getItem('${CONSENT_KEY}') === 'granted'; } catch (e) {}
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: granted ? 'granted' : 'denied',
    wait_for_update: 500
  });
}`;

export function generateStaticParams() {
  return [{ locale: "cs" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getDict(isLocale(locale) ? locale : "cs");
  return {
    metadataBase: new URL(locale === "en" ? "https://www.productive.tips" : "https://www.produktivni.cz"),
    title: { default: t.siteTitle, template: `%s · ${t.siteBrand}` },
    description: t.siteDescription,
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const t = getDict(locale);
  const p = (path: string) => localePath(locale, path);

  // „Pro koho“ má vlastní položku s podmenu profesí. Dřív se profese
  // schovávaly pod „AI“, kde je nikdo nehledal.
  const nav: { href: string; label: string; dropdown?: boolean }[] = [
    { href: p("/prirucka"), label: t.nav.handbook },
    { href: p("/tipy"), label: t.nav.tips },
    { href: p("/cesty"), label: t.nav.paths },
    { href: p(audienceBase(locale)), label: t.nav.forWhom, dropdown: true },
    { href: p("/ai"), label: t.nav.ai },
    { href: p("/flash"), label: "Flash" },
    { href: p("/agenti"), label: t.nav.agents },
    { href: p("/prompty"), label: t.nav.prompts },
    { href: p("/nastroje"), label: t.nav.tools },
    { href: p("/gadgety"), label: t.nav.gadgets },
    { href: p("/skoleni"), label: t.nav.training },
  ];

  // Index celowebového hledání pro overlay (Ctrl+K): schválně jen typ, slug
  // a titulek — bez excerptů, ať HTML stránek nenaroste (~38 kB na jazyk).
  const searchDocs: SearchIndexItem[] = [
    ...getAllChapters(locale).map((c) => ({ type: "kapitola" as const, slug: c.slug, title: c.title })),
    ...getAllTips(locale).map((tip) => ({ type: "tip" as const, slug: tip.slug, title: tip.title })),
    ...getAllNews(locale).map((n) => ({ type: "ai" as const, slug: n.slug, title: n.title })),
    ...getAllInterviews(locale).map((i) => ({
      type: "rozhovor" as const,
      slug: i.slug,
      title: interviewTitle(i, locale),
    })),
    ...getAllAgentMetas(locale).map((a) => ({ type: "agent" as const, slug: a.slug, title: a.title })),
  ];

  // Profese: podmenu „Pro koho“ na desktopu, vlastní skupina v mobilním menu.
  const proMenu = audiences.map((a) => ({
    href: audienceHref(a, locale),
    label: a.name[locale],
  }));
  const allProfessions = { href: p(audienceBase(locale)), label: t.pro.allProfessions };

  return (
    <html lang={locale} className={`${schibsted.variable} ${lora.variable} ${jetbrainsMono.variable}`}>
      <body>
        {/* React 19 přesune <link> do <head>. RSS je jen český, proto ho anglická mutace nenabízí. */}
        {locale === "cs" && (
          <link
            rel="alternate"
            type="application/rss+xml"
            title="Produktivní.cz — tipy, AI novinky a agenti"
            href="https://www.produktivni.cz/rss.xml"
          />
        )}
        <JsonLd data={websiteJsonLd(locale)} />
        <header className="sticky top-0 z-10 border-b border-hairline bg-paper">
          <div className="mx-auto flex max-w-[var(--page-max)] items-center justify-between gap-4 px-[var(--page-pad)] py-3.5">
            {/* Logo se nesmí mačkat: navigace vedle něj by slogan zlomila do tří řádků. */}
            <Link href={p("/")} className="flex flex-none items-center gap-3 no-underline">
              <Keycap size={38} />
              <span className="max-w-[132px] leading-none">
                <span className="display block text-[19px]">{t.siteName}</span>
                <span className="eyebrow mt-1 block text-accent">{t.siteTld}</span>
              </span>
            </Link>
            {/* Plná navigace až od 1260 px: deset položek se do užší hlavičky
                nevejde bez lámání. Pod tím ji nahrazuje jedno tlačítko Menu. */}
            <nav className="flex items-center gap-0.5 max-[1260px]:hidden" aria-label="Main navigation">
              {nav.map((item) =>
                item.dropdown ? (
                  <NavAi
                    key={item.href}
                    label={item.label}
                    menuLabel={t.nav.forWhomMenu}
                    items={proMenu}
                    footer={allProfessions}
                  />
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="draw-link px-2 py-2 text-[14px] font-semibold whitespace-nowrap"
                  >
                    {item.label}
                  </Link>
                ),
              )}
              <SearchTrigger label={t.search.open} />
              <BookmarkLink href={p("/ulozene")} label={t.footer.saved} />
              <LangSwitch locale={locale} />
              <Link
                href={p("/newsletter")}
                className="ml-1 bg-ink px-3 py-2.5 text-[13px] font-bold whitespace-nowrap text-paper transition-colors hover:bg-accent hover:text-accent-ink"
              >
                {t.nav.subscribe}
              </Link>
            </nav>
            {/* Telefon a tablet: jediná řada — logo, lupa, menu. */}
            <div className="flex items-center gap-2 min-[1260px]:hidden">
              <SearchTrigger
                label={t.search.open}
                className="inline-flex h-11 w-11 items-center justify-center"
              />
              <MobileMenu
                labels={{
                  menu: t.nav.menu,
                  open: t.nav.menuOpen,
                  close: t.nav.menuClose,
                  sections: t.nav.sections,
                }}
                sections={nav.filter((item) => !item.dropdown)}
                professionsLabel={t.nav.forProfession}
                professions={proMenu}
                allProfessions={allProfessions}
                extras={[{ href: p("/ulozene"), label: t.footer.saved }]}
                subscribe={{ href: p("/newsletter"), label: t.nav.subscribe }}
              >
                <LangSwitch locale={locale} />
              </MobileMenu>
            </div>
          </div>
          <SearchOverlay docs={searchDocs} locale={locale} labels={t.search} />
        </header>

        {/* Bez JavaScriptu by bloky .reveal (odhalované při scrollu) zůstaly
            neviditelné — nadpisy sekcí by nikdo neviděl. */}
        <noscript>
          <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
        </noscript>

        <main>{children}</main>
        <Analytics />
        {process.env.NODE_ENV === "production" && GA_ID && (
          <>
            {/* Google Consent Mode v2 — výchozí stav (denied) se nastaví ještě
                před načtením GA, takže než návštěvník klikne, neukládají se
                žádné cookies. Dřívější volbu bereme z localStorage, ať lišta
                neotravuje podruhé. Reklamní souhlas (ad_*) zůstává vždycky
                denied — lišta se na reklamní účely neptá. */}
            {/* Obyčejný inline <script> v HTML, ne next/script beforeInteractive:
                ten se na stránce 404 (notFound) do HTML nedostal, výchozí
                souhlas se nenastavil a ga4 skript spadl na „gtag is not
                defined“. Tenhle se provede při parsování vždycky. */}
            <script id="ga-consent-default" dangerouslySetInnerHTML={{ __html: GA_CONSENT_DEFAULT }} />
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
              strategy="afterInteractive"
            />
            {/* Pojistka: výchozí souhlas se tu nastaví znovu, kdyby inline
                skript výše z jakéhokoli důvodu neproběhl (je idempotentní).
                GA tak nikdy nedostane config dřív než consent default. */}
            <Script id="ga4" strategy="afterInteractive">
              {`${GA_CONSENT_DEFAULT}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
            </Script>
          </>
        )}
        {GA_ID && (
          <CookieConsent dict={t.cookies} privacyHref={p("/ochrana-osobnich-udaju")} />
        )}

        <footer className="mt-24 border-t-2 border-hairline-strong">
          {/* Přihlášení k newsletteru na každé stránce. Kde už stránka vlastní
              formulář má (články, homepage, /newsletter, nástroje), CSS pravidlo
              .footer-newsletter v globals.css tenhle blok schová, ať nejsou dva
              stejné formuláře pod sebou. */}
          <div className="footer-newsletter print-hide border-b border-hairline">
            <div className="mx-auto grid max-w-[var(--page-max)] gap-6 px-[var(--page-pad)] py-10 sm:grid-cols-2 sm:items-end">
              <div>
                <p className="eyebrow mb-2 text-faint">{t.footer.newsletterEyebrow}</p>
                <p className="max-w-[44ch] text-[15px] text-muted">{t.footer.newsletterDesc}</p>
              </div>
              <div className="max-w-md">
                <NewsletterForm source="footer" locale={locale} />
              </div>
            </div>
          </div>
          <div className="mx-auto grid max-w-[var(--page-max)] gap-10 px-[var(--page-pad)] py-14 sm:grid-cols-3">
            <div>
              <div className="flex items-center gap-3">
                <Keycap size={32} />
                <span className="display text-[16px]">{t.siteBrand}</span>
              </div>
              <p className="mt-4 max-w-[38ch] text-[13.5px] leading-relaxed text-muted">
                {t.footer.about}
              </p>
            </div>
            <div>
              <div className="eyebrow mb-4 text-faint">{t.footer.contentLabel}</div>
              <ul className="space-y-2 text-[14px] font-semibold">
                <li><Link href={p("/prirucka")} className="draw-link">{t.footer.handbook}</Link></li>
                <li><Link href={p("/tipy")} className="draw-link">{t.footer.tips}</Link></li>
                <li><Link href={p("/ai")} className="draw-link">{t.footer.aiSection}</Link></li>
                <li><Link href={p("/agenti")} className="draw-link">{t.footer.agents}</Link></li>
                <li><Link href={p("/prompty")} className="draw-link">{t.footer.prompts}</Link></li>
                <li><Link href={p("/sablony")} className="draw-link">{t.footer.templates}</Link></li>
                <li><Link href={p("/gadgety")} className="draw-link">{t.footer.gadgets}</Link></li>
                <li><Link href={p("/rozhovory")} className="draw-link">{t.footer.interviews}</Link></li>
                <li><Link href={p("/z-praxe")} className="draw-link">{t.footer.practice}</Link></li>
                <li><Link href={p("/slovnik")} className="draw-link">{t.footer.glossary}</Link></li>
                <li><Link href={p("/kam-dal")} className="draw-link">{t.footer.resources}</Link></li>
                <li><Link href={p("/konektory")} className="draw-link">{t.footer.connectors}</Link></li>
                <li><Link href={p("/flash")} className="draw-link">{t.footer.flash}</Link></li>
                <li><Link href={p("/nove")} className="draw-link">{t.footer.whatsNew}</Link></li>
                <li><Link href={p("/zmeny")} className="draw-link">{t.footer.changes}</Link></li>
                <li><Link href={p("/ulozene")} className="draw-link">{t.footer.saved}</Link></li>
                <li><Link href="/rss.xml" className="draw-link">{t.footer.rss}</Link></li>
              </ul>
            </div>
            <div>
              <div className="eyebrow mb-4 text-faint">{t.footer.coopLabel}</div>
              <ul className="space-y-2 text-[14px] font-semibold">
                <li><Link href={p("/kurz")} className="draw-link">{t.footer.course}</Link></li>
                <li><Link href={p("/newsletter")} className="draw-link">{t.footer.newsletter}</Link></li>
                <li><Link href={p("/newsletter/archiv")} className="draw-link">{t.footer.newsletterArchive}</Link></li>
                <li><Link href={p("/o-projektu")} className="draw-link">{t.footer.aboutProject}</Link></li>
                <li><a href="https://josefpavlovic.cz" target="_blank" rel="noopener noreferrer" className="draw-link">josefpavlovic.cz</a></li>
                <li><Link href={p("/ochrana-osobnich-udaju")} className="draw-link">{t.footer.privacy}</Link></li>
                {GA_ID && <li><CookieSettingsLink label={t.cookies.settings} /></li>}
              </ul>
            </div>
          </div>
          <div className="border-t border-hairline">
            <div className="eyebrow mx-auto max-w-[var(--page-max)] px-[var(--page-pad)] py-5 text-faint">
              © {new Date().getFullYear()} {t.footer.copyright}
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
