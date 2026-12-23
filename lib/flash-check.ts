/**
 * Strojové pojistky rubriky Flash. Zprávy nikdo před vydáním neschvaluje,
 * takže co neprojde tady, nevyjde. Kontrola proti zdroji podruhé čte i AI
 * (lib/flash-ai.ts); tohle je část, na které AI nic nezmění.
 */

export type FlashText = { titleCs: string; textCs: string; titleEn: string; textEn: string };

export const LIMITS = { titleMin: 15, titleMax: 100, textMin: 60, textMax: 420 };

/** Pomlčky v textu docs/STYL.md nechce; je to jediná oprava, kterou jde udělat strojově. */
export function tidy(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .replace(/\s+[—–]\s+/g, ", ")
    .trim();
}

/**
 * Čísla v textu jako holé číslice: „1,5“ i „1.5“ → 15, „1 500“ i „1,500“ → 1500.
 * Díky tomu jde porovnat český zápis s anglickým.
 */
export function numbersIn(text: string): string[] {
  const found = text.match(/\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?!\d)|\d+(?:[.,]\d+)*/g) ?? [];
  return found.map((n) => n.replace(/\D/g, ""));
}

/** Čísla, která ve zdroji nejsou. Do 12 se neřeší: bývají ve zdroji slovy („three plans“). */
export function unsupportedNumbers(text: string, source: string): string[] {
  const known = new Set([...numbersIn(source), ...(source.match(/\d+/g) ?? [])]);
  return numbersIn(text).filter((n) => Number(n) > 12 && !known.has(n));
}

const BANNED = [
  /revoluční|převratn|game.?changer|přelomov/i,
  /v dnešní době|ve světě, kde|stojí za zmínku|v neposlední řadě/i,
  /seamless|groundbreaking|revolutionary|dive in/i,
];

/** Důvod, proč zpráva nesmí ven, nebo `null`, když je v pořádku. */
export function rejectReason(t: FlashText, source: string): string | null {
  for (const title of [t.titleCs, t.titleEn]) {
    if (title.length < LIMITS.titleMin || title.length > LIMITS.titleMax) return `délka titulku (${title.length})`;
  }
  for (const text of [t.textCs, t.textEn]) {
    if (text.length < LIMITS.textMin || text.length > LIMITS.textMax) return `délka textu (${text.length})`;
  }
  const all = Object.values(t).join("\n");
  // Odkaz doplňuje web ze zdroje; adresa nebo značka v textu znamená podvržený obsah.
  if (/https?:|www\.|<[a-z/]|\]\(/i.test(all)) return "odkaz nebo značka v textu";
  if (/[!]|\p{Extended_Pictographic}/u.test(all)) return "vykřičník nebo emoji";
  const banned = BANNED.find((re) => re.test(all));
  if (banned) return `zakázaný obrat (${all.match(banned)?.[0]})`;
  if (!/[ěščřžýáíéúů]/i.test(t.textCs)) return "český text není česky";
  const numbers = unsupportedNumbers(all, source);
  if (numbers.length > 0) return `číslo mimo zdroj (${numbers.join(", ")})`;
  return null;
}
