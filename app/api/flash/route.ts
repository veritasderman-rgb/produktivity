import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { rejectUnauthorizedCron } from "@/lib/api-guard";
import { flashSql } from "@/lib/flash";
import { runFlash } from "@/lib/flash-run";

/**
 * Rubrika Flash (postup a pravidla: docs/FLASH.md).
 *
 * GET    denní běh z Vercel Cronu; druhý cron o hodinu později je záloha.
 *        `FLASH_ENABLED=0` ho vypne.
 * DELETE ?id=123 stáhne zprávu z webu (v databázi zůstane skrytá, takže se
 *        stejný zdroj nevrátí).
 */
export const maxDuration = 300;
/** Dotazy do databáze se tu nikdy nesmějí brát z cache. */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rejected = rejectUnauthorizedCron(req);
  if (rejected) return rejected;
  if (process.env.FLASH_ENABLED === "0") return NextResponse.json({ ok: true, skipped: "vypnuto" });
  try {
    const report = await runFlash();
    console.log("Flash:", JSON.stringify(report));
    return NextResponse.json({ ok: true, ...report });
  } catch (e) {
    console.error("Flash: běh selhal:", e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const rejected = rejectUnauthorizedCron(req);
  if (rejected) return rejected;
  const id = Number(new URL(req.url).searchParams.get("id"));
  const sql = flashSql();
  if (!Number.isInteger(id) || id <= 0 || !sql) return NextResponse.json({ error: "chybí id nebo databáze" }, { status: 400 });
  const rows = await sql`UPDATE flash SET hidden = true WHERE id = ${id} RETURNING title_cs`;
  if (rows.length === 0) return NextResponse.json({ error: "zpráva neexistuje" }, { status: 404 });
  revalidatePath("/[locale]", "page");
  revalidatePath("/[locale]/flash", "page");
  revalidatePath("/[locale]/flash/[den]", "page");
  revalidatePath("/flash.xml");
  return NextResponse.json({ ok: true, hidden: rows[0].title_cs });
}
