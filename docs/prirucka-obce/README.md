# Příručka „AI a data v práci zastupitele“ (nadstranická)

Zdroj pro `public/obce/` (pc.html, mobil.html, ai-a-data-pro-zastupitele.pdf). Je to lead magnet
stránky `/skoleni/obce`: čtenář ji dostane e-mailem po potvrzení odběru (zdroj `obce`).
Stránky mají hlavičku noindex (`next.config.ts`).

Vychází z pirátské verze v `docs/prirucka-zastupitele`, ale bez stranických odkazů a konektoru
Piráti KB a bez části o interpelacích.

- `src/*.md` — kapitoly psané přímo pro příručku,
- články z `content/` se načítají podle seznamu `PARTS` v `build.py`,
- `python3 docs/prirucka-obce/build.py` (z kořene repa) vytvoří HTML i PDF rovnou v `public/obce/`.
  PDF potřebuje Playwright s Chromiem a lokální `@font-face` v souboru z proměnné `FONTS_CSS`.
