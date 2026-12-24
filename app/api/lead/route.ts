import { NextResponse } from "next/server";
import { clip, isBotSubmission, isRateLimited, MAX_EMAIL_LENGTH } from "@/lib/api-guard";

// Poptávka školení — kontakt jde do Brevo s tagem "skoleni-lead".
// Vyžaduje env BREVO_API_KEY (a volitelně BREVO_SKOLENI_LIST_ID).
// Anti-spam: honeypot `web` + časová pojistka (lib/api-guard.ts); texty mají
// horní limit délky. Existujícímu kontaktu se nepřepisuje SOURCE — jinak by
// účastník kurzu (SOURCE=kurz) vypadl z /api/kurz-drip.
export async function POST(req: Request) {
  let data: Record<string, unknown>;
  try {
    data = await req.json();
  } catch {
    return NextResponse.json({ error: "Neplatný požadavek." }, { status: 400 });
  }

  const email = data.email;
  if (typeof email !== "string" || email.length > MAX_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Zadejte platný e-mail." }, { status: 400 });
  }

  // Robot dostane stejnou odpověď jako člověk, jen se nic neuloží.
  if (isBotSubmission(data.web, data.elapsed)) {
    console.warn("Lead: odmítnuto jako bot");
    return NextResponse.json({ ok: true });
  }

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Formulář právě spouštíme. Napište mi prosím zatím napřímo — odkaz najdete na stránce O projektu.",
      },
      { status: 503 },
    );
  }

  if (isRateLimited(req, "lead", 10)) {
    return NextResponse.json(
      { error: "Odeslání se nepovedlo. Zkuste to prosím znovu." },
      { status: 429 },
    );
  }

  const listId = Number(process.env.BREVO_SKOLENI_LIST_ID);
  const headers = { "api-key": apiKey, "Content-Type": "application/json" };
  const existing = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(email)}`, {
    headers,
  });
  const res = await fetch("https://api.brevo.com/v3/contacts", {
    method: "POST",
    headers,
    body: JSON.stringify({
      email,
      updateEnabled: true,
      ...(listId ? { listIds: [listId] } : {}),
      attributes: {
        JMENO: clip(data.name, 100),
        FIRMA: clip(data.company, 150),
        TYM: clip(data.teamSize, 40),
        POZNAMKA: clip(data.note, 1000),
        ...(existing.ok
          ? {}
          : { SOURCE: data.segment === "obce" ? "skoleni-obce" : "skoleni-lead" }),
      },
    }),
  });

  if (!res.ok && res.status !== 204) {
    const detail = await res.text();
    console.error("Brevo lead failed:", res.status, detail);
    return NextResponse.json(
      { error: "Odeslání se nepovedlo. Zkuste to prosím znovu." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
