import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createCatchUpDraft, createDraft, DRAFT_WEEKDAY, weekdayOf } from "@/lib/newsletter-draft";
import { SEND_WEEKDAY } from "@/lib/newsletter-schedule";
import { todayPrague } from "@/lib/publish";
import { rejectUnauthorizedCron } from "@/lib/api-guard";

/**
 * Denní obnova webu kvůli frontě publikování (lib/publish.ts).
 *
 * Článek s dnešním datem má vyjít dnes. Hlavní stránky se obnovují samy
 * každou hodinu, ale zbytek webu (profesní stránky, cesty, vyhledávací
 * index v layoutu) je vygenerovaný při nasazení a nového článku by si
 * všiml až s dalším deployem. Tenhle endpoint proto jednou denně krátce
 * po půlnoci označí celý web k obnově; každá stránka se pak přegeneruje
 * při první návštěvě. Volá ho Vercel Cron (vercel.json).
 *
 * Ve středu navíc připraví týdenní newsletter z článků vydaných za posledních
 * sedm dní (lib/newsletter-draft.ts) a v Brevo ho naplánuje na pevný termín
 * z lib/newsletter-schedule.ts (čtvrtek 8:00). Do té doby jde číslo v Brevo
 * upravit nebo plánování zrušit. Ručně: `?newsletter=1`.
 *
 * Ve čtvrtek (den rozeslání) zkontroluje, že středeční číslo opravdu vzniklo.
 * Když ne, založí ho jako koncept bez termínu a pošle o tom e-mail.
 */
export async function GET(req: Request) {
  // Stejná autorizace jako u /api/kurz-drip — bez CRON_SECRET se neprovede nic.
  const rejected = rejectUnauthorizedCron(req);
  if (rejected) return rejected;

  revalidatePath("/", "layout");

  const today = todayPrague();
  const forced = new URL(req.url).searchParams.get("newsletter") === "1";
  const weekday = weekdayOf(today);
  const newsletter =
    forced || weekday === DRAFT_WEEKDAY
      ? [await createDraft("cs", today), await createDraft("en", today)]
      : weekday === SEND_WEEKDAY
        ? [await createCatchUpDraft("cs", today), await createCatchUpDraft("en", today)]
        : undefined;

  return NextResponse.json({ ok: true, today, newsletter });
}
