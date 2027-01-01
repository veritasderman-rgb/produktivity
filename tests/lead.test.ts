import { describe, expect, it } from "vitest";
import { otisk } from "../lib/api-guard";
import { leadAttributes } from "../lib/lead";

const nova = { JMENO: "Jana", FIRMA: "Obec", TYM: "5", POZNAMKA: "Máme zájem" };
const ted = new Date("2027-01-01T12:00:00Z");

describe("leadAttributes", () => {
  it("nový kontakt dostane všechno včetně zdroje", () => {
    expect(leadAttributes(nova, null, "skoleni-lead", ted)).toEqual({ ...nova, SOURCE: "skoleni-lead" });
  });

  it("existující kontakt se nepřepíše, doplní se jen prázdné a poptávka jde do poznámky", () => {
    const a = leadAttributes(nova, { JMENO: "Petr", FIRMA: "", POZNAMKA: "stará", SOURCE: "kurz" }, "skoleni-obce", ted);
    expect(a.JMENO).toBeUndefined();
    expect(a.SOURCE).toBeUndefined();
    expect(a.FIRMA).toBe("Obec");
    expect(a.POZNAMKA).toBe("[2027-01-01 skoleni-obce] Jana · Obec · 5 · Máme zájem\nstará");
  });
});

describe("otisk", () => {
  it("nezávisí na velikosti písmen a adresu neobsahuje", () => {
    expect(otisk("Jana@Example.cz")).toBe(otisk("jana@example.cz"));
    expect(otisk("jana@example.cz")).toMatch(/^[0-9a-f]{12}$/);
  });
});
