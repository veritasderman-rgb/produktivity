/**
 * Sdílené jádro hledání — používá ho stránka /hledat (SearchAll), vrstva
 * Ctrl+K (SearchOverlay) i tematické stránky /temata/*.
 *
 * Dřív se hledal celý dotaz jako jeden podřetězec, takže „zápis z porady“
 * našel jen texty s přesně touhle frází a „zapis porada“ nenašel nic.
 * Teď se dotaz rozdělí na slova, každé se zkrátí na kmen (čeština skloňuje:
 * porada / porady / poradě) a porovnává se se začátky slov v textu.
 *
 * Soubor nesmí importovat nic ze serveru (fs) — běží i v prohlížeči.
 */

/** Bez diakritiky, spojovníků a velkých písmen — „email“ najde „e-mail“. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[-‐‑]/g, "")
    .toLowerCase();
}

/** Slova, která v dotazu nenesou význam — nevyžadujeme, aby se v textu našla. */
const STOPWORDS = new Set([
  // cs
  "a", "i", "o", "u", "k", "s", "v", "z", "ke", "ku", "se", "si", "ve", "ze", "na", "do", "od", "po",
  "pro", "pri", "bez", "nad", "pod", "za", "je", "to", "ten", "ta", "jak", "co", "kde", "kdy", "proc",
  "nebo", "ani", "ale", "aby", "ze", "byt", "mam", "mit", "chci", "jde", "lze",
  // en
  "the", "an", "of", "to", "in", "on", "for", "and", "or", "is", "are", "how", "what", "with", "my", "do",
]);

/**
 * Koncovky, které se z konce slova odříznou (delší dřív). Jde o hrubé
 * zkrácení na kmen, ne o lingvistiku: stačí, aby se sešly tvary jednoho slova.
 */
const SUFFIXES = [
  "ovani", "ovat", "ami", "emi", "ymi", "imi", "ych", "ich", "ach", "ech", "eho", "emu", "ove",
  "ing", "um", "ou", "em", "im", "ym", "om", "am",
  "a", "e", "i", "o", "u", "y",
];

/** Kmen se nikdy nezkrátí pod tuhle délku — „data“ zůstane „dat“, ne „d“. */
const MIN_STEM = 3;

export function stem(word: string): string {
  if (/\d/.test(word)) return word;
  // Anglické množné číslo („prompts“, „emails“, „notes“). Po a/i/o/u/y se „s“
  // nechává: české „zápis“ nebo „status“ množné číslo nejsou.
  if (/[^aiouys]s$/.test(word) && word.length - 1 >= MIN_STEM) return word.slice(0, -1);
  for (const suffix of SUFFIXES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= MIN_STEM) {
      return word.slice(0, word.length - suffix.length);
    }
  }
  return word;
}

function words(normalized: string): string[] {
  return normalized.split(/[^a-z0-9+#]+/).filter(Boolean);
}

export type ParsedQuery = {
  /** Celý dotaz po normalizaci — pro bonus za přesnou frázi. */
  phrase: string;
  /** Kmeny významových slov dotazu (bez duplicit). */
  stems: string[];
};

export function parseQuery(query: string): ParsedQuery | null {
  const phrase = normalizeText(query.trim()).replace(/\s+/g, " ");
  if (phrase.length < 2) return null;
  const all = words(phrase);
  const meaningful = all.filter((w) => !STOPWORDS.has(w) && w.length >= 2);
  // Dotaz jen ze stop slov („jak na to“) — hledáme aspoň je, ať není prázdno.
  const used = meaningful.length > 0 ? meaningful : all;
  const stems = Array.from(new Set(used.map(stem)));
  return stems.length > 0 ? { phrase, stems } : null;
}

/** Připravený text jednoho pole: normalizovaná podoba + jednotlivá slova. */
export type PreparedField = { text: string; words: string[] };

export function prepareField(s: string): PreparedField {
  const text = normalizeText(s);
  return { text, words: words(text) };
}

function fieldHas(field: PreparedField, s: string): boolean {
  // Krátké kmeny (ai, gtd, sql…) musí sedět na celé slovo, jinak by „ai“
  // trefilo každé slovo začínající na „ai“ a hlavně polovinu textů přes prefix.
  if (s.length <= 2) return field.words.includes(s);
  return field.words.some((w) => w.startsWith(s));
}

export type Scored = {
  /** Kolik slov dotazu se v dokumentu našlo. */
  matched: number;
  score: number;
};

/**
 * Ohodnotí dokument proti dotazu. Titulek váží víc než perex; přesná fráze
 * dostane bonus, takže dřívější „přesné“ výsledky zůstávají nahoře.
 */
export function scoreDoc(q: ParsedQuery, title: PreparedField, excerpt?: PreparedField): Scored {
  let matched = 0;
  let score = 0;
  for (const s of q.stems) {
    const inTitle = fieldHas(title, s);
    const inExcerpt = excerpt ? fieldHas(excerpt, s) : false;
    if (inTitle || inExcerpt) matched += 1;
    if (inTitle) score += 4;
    if (inExcerpt) score += 1;
  }
  if (title.text.includes(q.phrase)) score += title.text.startsWith(q.phrase) ? 8 : 6;
  if (excerpt?.text.includes(q.phrase)) score += 2;
  return { matched, score };
}

export type SearchOutcome<T> = {
  items: T[];
  /**
   * true = žádný dokument neobsahuje všechna slova dotazu, výsledky jsou
   * jen částečné shody (aspoň jedno slovo). UI na to má upozornit.
   */
  partial: boolean;
  /** Počet shod před oříznutím na `limit`. */
  total: number;
};

/**
 * Prohledá připravený index. Nejdřív vyžaduje všechna slova dotazu; když
 * tak nenajde nic, vrátí částečné shody seřazené podle počtu trefených slov.
 */
export function searchIndex<T>(
  index: { item: T; title: PreparedField; excerpt?: PreparedField; boost?: number }[],
  query: string,
  limit: number,
): SearchOutcome<T> {
  const q = parseQuery(query);
  if (!q) return { items: [], partial: false, total: 0 };

  const scored = index
    .map((entry, order) => {
      const s = scoreDoc(q, entry.title, entry.excerpt);
      // `boost` posouvá celý typ obsahu (prompty pod návod, ze kterého pocházejí).
      return { entry, order, matched: s.matched, score: s.score + (entry.boost ?? 0) };
    })
    .filter((x) => x.matched > 0);

  const full = scored.filter((x) => x.matched === q.stems.length);
  const pool = full.length > 0 ? full : scored;
  pool.sort((a, b) => b.matched - a.matched || b.score - a.score || a.order - b.order);

  return {
    items: pool.slice(0, limit).map((x) => x.entry.item),
    partial: full.length === 0 && pool.length > 0,
    total: pool.length,
  };
}
