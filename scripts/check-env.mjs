/**
 * Zastaví produkční build na Vercelu, když chybí CRON_SECRET.
 *
 * Bez něj crony (vercel.json) vracejí 503 a kurz, publikace, newsletter ani
 * Flash neběží — a web přitom vypadá v pořádku. Tak to bylo 21.–23. 12. 2026.
 * Neúspěšný build nechá běžet předchozí nasazení a pošle e-mail.
 * Lokálně, v CI a v náhledech se nic nekontroluje.
 */
if (process.env.VERCEL_ENV === "production" && !process.env.CRON_SECRET) {
  console.error("Chybí CRON_SECRET (Vercel → Settings → Environment Variables → Production). Bez něj neběží žádný cron.");
  process.exit(1);
}
