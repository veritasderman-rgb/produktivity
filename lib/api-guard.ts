import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Společná ochrana API endpointů: autorizace cronů a filtr robotů ve formulářích.
 */

/**
 * Autorizace cron endpointů (vercel.json). Vercel Cron posílá
 * `Authorization: Bearer <CRON_SECRET>`, pokud je proměnná v projektu nastavená.
 *
 * Bez secretu se cron odmítne (fail closed). Dřív stačila hlavička
 * `x-vercel-cron`, jenže tu si může poslat kdokoli — a /api/publikace?newsletter=1
 * zakládá kampaň v Brevo, /api/kurz-drip rozesílá e-maily.
 *
 * Vrací odpověď s chybou, nebo `null`, když je požadavek v pořádku.
 */
export function rejectUnauthorizedCron(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("Cron odmítnut: v prostředí chybí CRON_SECRET.");
    return NextResponse.json({ error: "CRON_SECRET není nastaven" }, { status: 503 });
  }
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

/** Rychleji formulář vyplní a odešle jen robot (měřeno od načtení stránky). */
export const MIN_FILL_MS = 3000;

/**
 * Je odeslání formuláře od robota? Honeypot vyplněný, odesláno do 3 s od
 * načtení stránky, nebo chybějící pole (přímé volání API mimo formulář).
 * Robotovi endpoint odpoví stejně jako člověku, jen nic neuloží ani neodešle.
 */
export function isBotSubmission(hp: unknown, elapsed: unknown): boolean {
  return (
    typeof hp !== "string" ||
    hp !== "" ||
    typeof elapsed !== "number" ||
    !Number.isFinite(elapsed) ||
    elapsed < MIN_FILL_MS
  );
}

/** Text z formuláře: jen řetězec, oříznutý o mezery a na maximální délku. */
export function clip(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/** Otisk e-mailu do logu: pozná se opakovaná chyba u téhož kontaktu, adresa v logu není. */
export function otisk(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 12);
}

/** Horní limit délky e-mailové adresy (RFC 5321). */
export const MAX_EMAIL_LENGTH = 254;

const hits = new Map<string, number[]>();

/**
 * Pojistka proti hromadnému odesílání formulářů z jedné adresy. Počítadlo žije
 * v paměti instance, takže jde o brzdu, ne o tvrdý limit; na ten je potřeba
 * pravidlo ve Vercel Firewall.
 *
 * Vrací `true`, když adresa v daném okně limit vyčerpala.
 */
export function isRateLimited(req: Request, bucket: string, limit: number, windowMs = 10 * 60_000): boolean {
  // Na Vercelu obě hlavičky nastavuje platforma, klient je nepodvrhne.
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return false;
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const key = `${bucket}:${ip}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const limited = recent.length >= limit;
  if (!limited) recent.push(now);
  hits.set(key, recent);
  return limited;
}
