/**
 * Atributy poptávky školení pro Brevo.
 *
 * Formulář je veřejný a e-mail neověřuje, takže do něj kdokoli může napsat cizí
 * adresu. U kontaktu, který už v Brevu je, se proto vyplněné údaje nepřepisují:
 * doplní se jen prázdné a celá nová poptávka se připíše na začátek poznámky.
 */
export type Poptavka = { JMENO: string; FIRMA: string; TYM: string; POZNAMKA: string };

const MAX_POZNAMKA = 4000;

export function leadAttributes(
  nova: Poptavka,
  puvodni: Record<string, unknown> | null,
  source: string,
  ted = new Date(),
): Record<string, string> {
  if (!puvodni) return { ...nova, SOURCE: source };
  const stary = (k: string) => (typeof puvodni[k] === "string" ? (puvodni[k] as string).trim() : "");
  const vysledek: Record<string, string> = {};
  for (const k of ["JMENO", "FIRMA", "TYM"] as const) {
    if (nova[k] && !stary(k)) vysledek[k] = nova[k];
  }
  const radek = [nova.JMENO, nova.FIRMA, nova.TYM, nova.POZNAMKA].filter(Boolean).join(" · ");
  vysledek.POZNAMKA = [`[${ted.toISOString().slice(0, 10)} ${source}] ${radek}`, stary("POZNAMKA")]
    .filter(Boolean)
    .join("\n")
    .slice(0, MAX_POZNAMKA);
  return vysledek;
}
