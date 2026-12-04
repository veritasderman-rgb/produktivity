import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadForm } from "@/components/LeadForm";
import { NewsletterForm } from "@/components/NewsletterForm";
import { ogImage } from "@/lib/og";

// Školení AI a práce s veřejnými daty pro obce, města a úřady. Nadstranické —
// žádné odkazy na stranu ani na stranické nástroje. Jen česky.
//
// Ceny „od“ vycházejí z cenové rešerše v ZADANI.md §9 (doporučená startovní
// pozice). Mění se jen tady.
const PRICES = {
  workshop: "od 15 900 Kč",
  kurz: "od 29 900 Kč",
  web: "individuální nabídka",
};

const URL = "https://www.produktivni.cz/skoleni/obce";
const TITLE = "Školení AI a práce s veřejnými daty pro obce a úřady";
const DESCRIPTION =
  "Workshopy pro zastupitele a úředníky: podklady na jednání, usnesení, registr smluv a rozpočet, dotazy a žádosti podle 106 a odpovědi občanům s AI. Nadstranicky, na vaší vlastní agendě.";

const formats = [
  {
    name: "Workshop pro zastupitelstvo nebo úřad",
    time: "4 hodiny · u vás nebo online",
    desc: "Pravidla pro data, které předplatné stačí a jak připojit registr smluv a zákony. Pak naostro: rozbor bodu z vašeho příštího jednání a dotaz, na který se nedá odpovědět vágně.",
    price: PRICES.workshop,
    featured: false,
  },
  {
    name: "Celodenní kurz „Postav si datový web“",
    time: "8 hodin · prezenčně, i o víkendu",
    desc: "Každý odejde s vlastním přehledem nad daty své obce: usnesení, smlouvy a rozpočet na jednom místě. Podmínka: vlastní placený Claude nebo ChatGPT.",
    price: PRICES.kurz,
    featured: true,
  },
  {
    name: "Datový web pro obec na klíč",
    time: "rozsah podle domluvy",
    desc: "Přehled usnesení, smluv a rozpočtu postavený z veřejných dat, s pravidelnou aktualizací a správou. Pro radnici, která chce mít přehled pro občany, i pro zastupitele.",
    price: PRICES.web,
    featured: false,
  },
];

const modules = [
  "Pravidla pro data: co do AI patří a co ne",
  "Podklady na jednání: první průchod stovkami stran",
  "Usnesení: co rada uložila a co se s tím stalo",
  "Registr smluv, dotace a firmy přes Hlídač státu",
  "Rozpočet a hospodaření obce a jejích firem",
  "Dotazy zastupitele a žádosti podle 106 s hlídáním lhůt",
  "Odpovědi občanům a stránka k veřejnému projednání",
  "Dashboard zastupitele ve složce, bez serveru",
];

const examples = [
  {
    eyebrow: "Z praxe",
    title: "Naše Mariánky v přehledech",
    text: "Týdenní přehled dění v jednom městě z veřejných PDF: přes 13 tisíc bodů usnesení, 12 tisíc hlasování a skoro 7 tisíc smluv propojených s rozpočtem.",
    href: "/z-praxe/nase-marianky-prehled-radnice",
    external: false,
    cta: "Jak vznikl →",
  },
  {
    eyebrow: "Návod",
    title: "Dashboard zastupitele ve složce",
    text: "Jedna složka, jeden soubor s pravidly a stránka, kterou AI po každém jednání aktualizuje. Usnesení, projekty, dotazy a smlouvy na jednom místě.",
    href: "/agenti/sestava-dashboard-zastupitele-ve-slozce",
    external: false,
    cta: "Návod →",
  },
  {
    eyebrow: "Ukázka rozsahu",
    title: "SkoreZdravotnictvi.cz",
    text: "Občanský portál výkonnosti českého zdravotnictví s ~190 indikátory. Projekt, na který dřív bylo potřeba vývojové studio, postavený stejným způsobem, jaký na kurzu učím.",
    href: "https://skorezdravotnictvi.cz",
    external: true,
    cta: "Otevřít →",
  },
];

const tips = [
  { title: "Podklady na zastupitelstvo za večer", href: "/tipy/podklady-na-zastupitelstvo-s-ai" },
  { title: "Dotaz zastupitele, nebo žádost podle 106?", href: "/tipy/dotaz-zastupitele-nebo-zadost-106" },
  { title: "Hlídač státu jako nástroj", href: "/tipy/hlidac-statu-pro-novinare" },
  { title: "Zákony a judikatura přímo v chatu", href: "/tipy/paragrafiq-zakony-v-claude-a-chatgpt" },
];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "cs") return {};
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: URL },
    openGraph: { title: TITLE, description: DESCRIPTION, images: [ogImage(TITLE, "cs")] },
  };
}

export default async function TrainingMunicipalitiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "cs") notFound();

  return (
    <div className="mx-auto max-w-5xl px-6 py-14">
      <p className="eyebrow mb-2 text-faint">Pro obce, města a úřady</p>
      <h1 className="display text-[clamp(30px,5vw,48px)]">
        AI a veřejná data
        <br className="max-sm:hidden" /> pro zastupitele a úřady
      </h1>
      <p className="mt-5 max-w-[60ch] text-[16.5px] leading-relaxed text-muted">
        Workshopy, po kterých lidé umí s AI projít podklady na jednání, zkontrolovat smlouvy a rozpočet a odpovědět
        občanovi. Pracujeme na <strong className="text-ink">vaší vlastní agendě</strong>, ne na obecných ukázkách. Na
        tom, kdo za koho kandidoval, nezáleží. Vedu je já, Josef Pavlovic. Sám jsem byl osm let zastupitelem a z
        veřejných dat stavím přehledové weby.
      </p>

      <h2 className="display mt-14 mb-6 text-[clamp(20px,3vw,28px)]">Formáty</h2>
      <div className="grid gap-5 md:grid-cols-3">
        {formats.map((f) => (
          <div
            key={f.name}
            className={`flex flex-col border bg-card p-6 ${f.featured ? "border-2 border-accent" : "border-hairline-strong"}`}
          >
            {f.featured && <p className="eyebrow mb-3 text-accent">Nejvíc si odnesete</p>}
            <h3 className="text-[18px] font-bold">{f.name}</h3>
            <p className="eyebrow mt-1 text-faint">{f.time}</p>
            <p className="mt-4 grow text-[14px] leading-relaxed text-muted">{f.desc}</p>
            <p className="mt-5 text-[17px] font-bold text-ink">{f.price}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[14px] text-muted">
        Ceny „od“ jsou za skupinu do 15 lidí. Program a konečnou cenu upřesním podle rozsahu, do dvou pracovních dnů od
        poptávky.
      </p>

      <h2 className="display mt-14 mb-6 text-[clamp(20px,3vw,28px)]">Z čeho skládáme program</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {modules.map((m) => (
          <li key={m} className="flex gap-3 border border-hairline bg-card p-4 text-[14.5px] font-semibold">
            <span className="text-faint" aria-hidden="true">→</span>
            {m}
          </li>
        ))}
      </ul>

      <h2 className="display mt-14 mb-6 text-[clamp(20px,3vw,28px)]">Ukázky</h2>
      <div className="grid gap-5 md:grid-cols-3">
        {examples.map((e) => {
          const inner = (
            <>
              <p className="eyebrow mb-2 text-faint">{e.eyebrow}</p>
              <h3 className="text-[17px] font-bold">{e.title}</h3>
              <p className="mt-3 grow text-[14px] leading-relaxed text-muted">{e.text}</p>
              <span className="draw-link mt-4 text-[14px] font-bold text-ink">{e.cta}</span>
            </>
          );
          const cls = "flex flex-col border border-hairline-strong bg-surface p-6";
          return e.external ? (
            <a key={e.title} href={e.href} target="_blank" rel="noopener noreferrer" className={cls}>
              {inner}
            </a>
          ) : (
            <Link key={e.title} href={e.href} className={cls}>
              {inner}
            </Link>
          );
        })}
      </div>

      <div className="mt-14 grid grid-cols-1 gap-8 border border-hairline-strong bg-surface p-6 sm:p-7 md:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0">
          <p className="eyebrow mb-2 text-faint">Zdarma</p>
          <h2 className="display mb-3 text-[clamp(18px,2.5vw,24px)]">Příručka AI a data v práci zastupitele</h2>
          <p className="max-w-[52ch] text-[15px] leading-relaxed text-muted">
            Celý postup ze školení sepsaný na 41 stranách: pravidla pro data, úklid v počítači, konektory (Hlídač státu,
            Paragrafiq), podklady, usnesení, dotazy a žádosti o informace, kontrola hospodaření a dashboard. Všechny
            prompty v příloze.
          </p>
          <p className="mt-4 text-[14px] text-muted">Na webu k tomu najdete:</p>
          <ul className="mt-2 grid gap-1.5 text-[14.5px]">
            {tips.map((tip) => (
              <li key={tip.href}>
                <Link href={tip.href} className="draw-link font-semibold text-ink">
                  {tip.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 self-center">
          <NewsletterForm source="obce" locale="cs" offer="obce" />
        </div>
      </div>

      <div className="mt-16 border-t-2 border-hairline-strong pt-10">
        <h2 className="display mb-2 text-[clamp(20px,3vw,28px)]">Nezávazná poptávka</h2>
        <p className="mb-8 max-w-[52ch] text-[15px] text-muted">
          Napište mi, pro koho školení je a co byste chtěli zvládnout. Do dvou pracovních dnů se ozvu s návrhem programu
          a termínu.
        </p>
        <div className="max-w-2xl">
          <LeadForm locale="cs" segment="obce" />
        </div>
      </div>
    </div>
  );
}
