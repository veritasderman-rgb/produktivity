# Flash: krátké zprávy bez schvalování

Rubrika `/flash` vydává během dne krátké zprávy (2 až 3 věty, česky a anglicky)
s odkazem na původní zdroj. Vybírá, píše a kontroluje je AI. **Před vydáním je
nikdo nečte**; stránka to čtenářům říká. Všechno ostatní na webu dál prochází
schválením podle `docs/RUTINA.md`.

```
Vercel Cron 4:20 UTC (záloha 5:20)
   └─ /api/flash
        1. sběr        RSS a mapy webu, posledních 30 hodin   lib/flash-feeds.ts
        2. výběr       nejvýš 20 položek, jedna za událost    lib/flash-ai.ts
        3. originál    stáhne se celý článek, jinak konec     lib/flash-feeds.ts
        4. text        česky a anglicky, jen ze zdroje        lib/flash-ai.ts
        5. pojistky    délka, čísla, zakázané obraty, odkazy  lib/flash-check.ts
        6. druhé čtení AI porovná hotovou zprávu se zdrojem   lib/flash-ai.ts
        7. plán        7 až 21 h, po hodině nebo po půlhodině lib/flash-schedule.ts
   └─ databáze Neon, tabulka `flash` (`publish_at` = kdy se ukáže)
```

Málo zpráv znamená méně vydání. Nic se nedoplňuje do počtu.

## Co hlídá stroj

- odkaz pochází vždy ze staženého kanálu, AI ho nepíše ani nemění;
- číslo větší než 12, které není ve zdroji, zprávu zastaví;
- odkaz, HTML, emoji nebo vykřičník v textu zprávu zastaví;
- jedna adresa zdroje vyjde jen jednou.

Pojistky chyby omezí, nevyloučí. Kontrola čísel nepozná správné číslo ve
špatné větě, to má zachytit druhé čtení.

## Obsluha

**Stáhnout zprávu.** Číslo zprávy je v odkazu z RSS (`/flash.xml`) za `#f`:

```bash
curl -X DELETE -H "Authorization: Bearer $CRON_SECRET" "https://www.produktivni.cz/api/flash?id=123"
```

**Vypnout celou rubriku.** Ve Vercelu nastavit `FLASH_ENABLED=0` a znovu nasadit.
Zprávy už naplánované na dnešek přesto vyjdou; ty skryje v databázi:

```sql
UPDATE flash SET hidden = true WHERE publish_at > now();
```

**Co se dnes stalo.** Každý běh ukládá hlášení (kolik našel, co zamítl a proč,
které zdroje neodpověděly):

```sql
SELECT day, report FROM flash_runs ORDER BY day DESC LIMIT 7;
```

**Zdroje** jsou v `lib/flash-sources.ts`. Přidávat jen weby, které robotovi
dovolí otevřít i celý článek.
