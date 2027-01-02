# Produktivni.cz / productive.tips

Web o produktivitě a AI: příručka, tipy, AI novinky, články o agentech, kurz,
nástroje a školení. Běží na Vercelu, česky na produktivni.cz, anglicky na
productive.tips (směrování v `proxy.ts`).

Původní zadání: [ZADANI.md](./ZADANI.md). Redakční postup: [docs/RUTINA.md](./docs/RUTINA.md),
ověřování: [docs/OVEROVANI.md](./docs/OVEROVANI.md), styl: [docs/STYL.md](./docs/STYL.md).

## Stack

- Next.js 16 + React 19 + TypeScript + Tailwind 4 (pozor, Next.js 16 má jiné API — viz `AGENTS.md`)
- obsah v MDX v `content/` (anglická verze v `content/en/`), fronta publikování podle `date` (`lib/publish.ts`)
- Brevo (newsletter s double opt-in, kurz, poptávky), Resend + Neon (dotazník ke školení)

## Vývoj

```bash
npm ci
npm run dev          # lokální server
npm test             # unit testy (vitest)
npm run lint
npm run check:links  # interní odkazy a pole `date` ve frontmatteru
npm run build        # spustí i check:links
```

CI (`.github/workflows/ci.yml`) na každém PR spouští typy, lint, testy a build.

## Proměnné prostředí

| Proměnná | K čemu |
|---|---|
| `BREVO_API_KEY` | Brevo API (newsletter, kurz, poptávky, příspěvky Z praxe) |
| `BREVO_LIST_ID`, `BREVO_LIST_ID_EN` | seznam odběratelů CZ / EN |
| `BREVO_SKOLENI_LIST_ID` | seznam poptávek školení (volitelné) |
| `BREVO_SENDER_EMAIL` | odesílatel transakčních e-mailů |
| `OPTIN_SECRET` | klíč podpisu potvrzovacích odkazů; bez něj se odvozuje z `BREVO_API_KEY` a rotace klíče zneplatní rozeslané odkazy |
| `CRON_SECRET` | **povinné** — bez něj crony vrací 503 a nic neprovedou |
| `NEWSLETTER_AUTOSEND` | `0` = newsletter jen jako koncept, bez naplánování |
| `DATABASE_URL` | Neon: dotazník ke školení a rubrika Flash |
| `RESEND_API_KEY`, `PIRATI_DOTAZNIK_FROM` | dotazník ke školení |
| `PIRATI_DOTAZNIK_UZAVREN` | `1` = dotazník ke školení už nepřijímá odpovědi |
| `ANTHROPIC_API_KEY` | rubrika Flash (výběr, psaní a kontrola zpráv) |
| `FLASH_ENABLED` | `0` = denní běh Flash se vypne, vydané zprávy zůstanou |
| `FLASH_MODEL` | jiný model pro Flash (výchozí je v `lib/flash-ai.ts`) |
| `SITE_URL`, `CS_DOMAIN`, `EN_DOMAIN` | domény (výchozí hodnoty v kódu) |
| `NEXT_PUBLIC_GA_ID` | Google Analytics (Consent Mode v2) |
| `SHOW_SCHEDULED`, `PUBLISH_TODAY` | náhled naplánovaných článků / podvržené dnešní datum |

## Crony (`vercel.json`)

| Endpoint | Kdy (UTC) | Co dělá |
|---|---|---|
| `/api/kurz-drip` | denně 6:00 | rozešle další díl sedmidenního kurzu |
| `/api/publikace` | denně 23:10 | obnoví web kvůli frontě publikování; ve středu připraví newsletter na čtvrtek 8:00; ve čtvrtek ho dožene jako koncept, když ve středu nevznikl |
| `/api/flash` | denně 4:20, záloha 5:20 | připraví krátké zprávy na celý den (`docs/FLASH.md`) |

Všechny vyžadují hlavičku `Authorization: Bearer $CRON_SECRET` (Vercel ji posílá sám, když je proměnná nastavená).

## Bezpečnost

- formuláře (`/api/subscribe`, `/api/lead`, `/api/practice`, `/api/pirati-dotaznik`) mají honeypot a časovou pojistku (`lib/api-guard.ts`); rate limit je potřeba nastavit ve Vercel Firewall
- základní bezpečnostní hlavičky v `next.config.ts`; CSP omezuje `base-uri`, `object-src`, `frame-ancestors` a `form-action`; `script-src` chybí (inline skripty Consent Mode a JSON-LD by potřebovaly nonce)
