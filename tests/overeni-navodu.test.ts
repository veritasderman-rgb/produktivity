import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { spust, zkontroluj, zprava } from "../scripts/overeni-navodu.mjs";

const navod = (slug: string) => ({ slug, titul: slug, telo: "Klikněte na **Nastavení** a zvolte Export." });
const vystup = {
  potvrzeno: [{ tvrzeni: "Export", zdroj_url: "https://example.com/a" }],
  nalezy: [{ citace: "Klikněte na Nastavení", verdikt: "zastarale", zavaznost: "vysoka", duvod: "x", oprava: null, zdroj_url: "https://example.com/b" }],
};
const volby = (extra = {}) => ({
  slozka: fs.mkdtempSync(path.join(os.tmpdir(), "overeni-")),
  strop: 10, stropNavodu: 2, konec: Date.now() + 60000, soubezne: 2, model: "x", log: () => {}, pauza: 1, ...extra,
});

describe("ověření návodů", () => {
  it("označí citaci, která v návodu není, a nález bez odkazu", () => {
    const r = zkontroluj(navod("a"), { ...vystup, nalezy: [...vystup.nalezy, { ...vystup.nalezy[0], citace: "něco jiného", zdroj_url: null }] });
    expect(r.nalezy[0].vyhrady).toBeUndefined();
    expect(r.nalezy[1].vyhrady).toHaveLength(2);
  });

  it("nepřekročí strop ani se souběžnými návody", async () => {
    const r = await spust(Array.from({ length: 20 }, (_, i) => navod(`n${i}`)), volby({ zavolej: async () => ({ cena: 2, vystup }) }));
    expect(r.utraceno).toBeLessThanOrEqual(10);
    expect(r.duvod).toBe("dosažen strop útraty");
  });

  it("hotový návod podruhé neplatí", async () => {
    const v = volby({ zavolej: async () => ({ cena: 1, vystup }) });
    await spust([navod("a")], v);
    const r = await spust([navod("a")], v);
    expect(r).toMatchObject({ utraceno: 0, hotovo: 1 });
    expect(zprava([JSON.parse(fs.readFileSync(path.join(v.slozka, "navody", "a.json"), "utf8"))], 1, "hotovo")).toContain("| a | 1 | 1 | 0 | 0 | 0 |");
  });

  it("po čtyřech chybách za sebou skončí", async () => {
    let volani = 0;
    const v = volby({
      soubezne: 1, zavolej: async () => { volani++; return { cena: 1.5, vystup: null, chyba: "kredit" }; },
    });
    const r = await spust(Array.from({ length: 20 }, (_, i) => navod(`n${i}`)), v);
    expect(volani).toBe(4);
    expect(fs.readFileSync(path.join(v.slozka, "zprava.md"), "utf8")).toContain("6.00 USD za 4 nedokončených");
    expect(r.duvod).toBe("čtyři chyby za sebou");
  });
});
