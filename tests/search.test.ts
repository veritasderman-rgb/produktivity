import { describe, expect, it } from "vitest";
import {
  normalizeText,
  parseQuery,
  prepareField,
  scoreDoc,
  searchIndex,
  stem,
} from "@/lib/search";

describe("normalizeText", () => {
  it("odstraní diakritiku a velká písmena", () => {
    expect(normalizeText("Zápis Z PORADY")).toBe("zapis z porady");
    expect(normalizeText("Příliš žluťoučký kůň")).toBe("prilis zlutoucky kun");
  });

  it("odstraní spojovníky, takže e-mail = email", () => {
    expect(normalizeText("e-mail")).toBe("email");
    expect(normalizeText("e\u2011mail")).toBe("email");
    expect(normalizeText("e\u2010mail")).toBe("email");
  });
});

describe("stem", () => {
  it("sjednotí české tvary jednoho slova", () => {
    expect(stem("porada")).toBe("porad");
    expect(stem("porady")).toBe("porad");
    expect(stem("poradou")).toBe("porad");
    expect(stem("poradach")).toBe("porad");
  });

  it("odřízne delší koncovku dřív než kratší", () => {
    expect(stem("automatizovani")).toBe("automatiz");
  });

  it("nezkrátí kmen pod 3 znaky", () => {
    expect(stem("data")).toBe("dat");
    expect(stem("ano")).toBe("ano");
    expect(stem("ai")).toBe("ai");
    expect(stem("dom")).toBe("dom");
    expect(stem("kava")).toBe("kav");
  });

  it("anglické plurály zkrátí", () => {
    expect(stem("prompts")).toBe("prompt");
    expect(stem("emails")).toBe("email");
    expect(stem("notes")).toBe("note");
  });

  it("s po samohlásce nebo y/s nechá (zapis, status)", () => {
    expect(stem("zapis")).toBe("zapis");
    expect(stem("status")).toBe("status");
    expect(stem("bonus")).toBe("bonus");
  });

  it("slovo s číslicí nechá beze změny", () => {
    expect(stem("gpt4")).toBe("gpt4");
    expect(stem("2026a")).toBe("2026a");
  });
});

describe("parseQuery", () => {
  it("příliš krátký dotaz vrací null", () => {
    expect(parseQuery("")).toBeNull();
    expect(parseQuery(" a ")).toBeNull();
  });

  it("normalizuje frázi a zkrátí mezery", () => {
    expect(parseQuery("  Zápis   z  porady ")?.phrase).toBe("zapis z porady");
  });

  it("vyhodí stop slova", () => {
    expect(parseQuery("zápis z porady")?.stems).toEqual(["zapis", "porad"]);
    expect(parseQuery("how to write the email")?.stems).toEqual(["writ", "email"]);
  });

  it("dotaz jen ze stop slov je zachován", () => {
    const q = parseQuery("jak na to");
    expect(q).not.toBeNull();
    expect(q!.stems.length).toBeGreaterThan(0);
  });

  it("odstraní duplicitní kmeny", () => {
    expect(parseQuery("porada porady poradě")?.stems).toEqual(["porad"]);
  });

  it("zachová + a # (c#, c++)", () => {
    expect(parseQuery("c#")?.stems).toEqual(["c#"]);
  });
});

describe("scoreDoc", () => {
  const q = parseQuery("zapis porada")!;

  it("titulek váží víc než perex", () => {
    const inTitle = scoreDoc(q, prepareField("Zápis z porady"), prepareField(""));
    const inExcerpt = scoreDoc(q, prepareField("Jiný nadpis"), prepareField("zapis porada"));
    expect(inTitle.matched).toBe(2);
    expect(inExcerpt.matched).toBe(2);
    expect(inTitle.score).toBeGreaterThan(inExcerpt.score);
  });

  it("přesná fráze na začátku titulku dostane bonus", () => {
    const start = scoreDoc(q, prepareField("Zapis porada v praxi"));
    const middle = scoreDoc(q, prepareField("Jak psát zapis porada"));
    expect(start.score).toBeGreaterThan(middle.score);
  });

  it("krátký kmen sedí jen na celé slovo", () => {
    const ai = parseQuery("ai")!;
    expect(scoreDoc(ai, prepareField("Airbnb pro firmy")).matched).toBe(0);
    expect(scoreDoc(ai, prepareField("AI pro firmy")).matched).toBe(1);
  });
});

describe("searchIndex", () => {
  const docs = [
    { id: "zapis", title: "Zápis z porady za pět minut", excerpt: "Jak z poznámek udělat zápis." },
    { id: "email", title: "E-mail bez stresu", excerpt: "Šablony pro e-maily." },
    { id: "prompts", title: "Knihovna promptů", excerpt: "Prompts, které fungují." },
    { id: "porada", title: "Porada na stojáka", excerpt: "Krátká porada." },
  ];
  const index = docs.map((d) => ({
    item: d.id,
    title: prepareField(d.title),
    excerpt: prepareField(d.excerpt),
  }));

  it("„zapis porada“ bez diakritiky najde „Zápis z porady“", () => {
    const r = searchIndex(index, "zapis porada", 10);
    expect(r.items).toEqual(["zapis"]);
    expect(r.partial).toBe(false);
  });

  it("„zápis z porady“ s diakritikou a stop slovem najde totéž", () => {
    expect(searchIndex(index, "zápis z porady", 10).items[0]).toBe("zapis");
  });

  it("skloňování: „poradě“ najde poradu", () => {
    expect(searchIndex(index, "poradě", 10).items).toContain("porada");
  });

  it("spojovník: „email“ najde „E-mail“ i „e-maily“", () => {
    expect(searchIndex(index, "email", 10).items).toEqual(["email"]);
    expect(searchIndex(index, "e-mail", 10).items).toEqual(["email"]);
  });

  it("anglický plurál: „prompt“ najde „promptů“ a „prompts“", () => {
    expect(searchIndex(index, "prompts", 10).items).toEqual(["prompts"]);
  });

  it("když nic nesedí na všechna slova, vrátí částečné shody", () => {
    const r = searchIndex(index, "zapis stresu", 10);
    expect(r.partial).toBe(true);
    expect(r.items.sort()).toEqual(["email", "zapis"]);
  });

  it("nenalezené a příliš krátké dotazy vrací prázdno", () => {
    expect(searchIndex(index, "xyzxyz", 10)).toEqual({ items: [], partial: false, total: 0 });
    expect(searchIndex(index, "a", 10).items).toEqual([]);
  });

  it("limit ořízne výsledky, total je před oříznutím", () => {
    const r = searchIndex(index, "porada", 1);
    expect(r.items).toHaveLength(1);
    expect(r.total).toBe(2);
  });

  it("boost posune položku výš", () => {
    const boosted = [
      { item: "a", title: prepareField("Porada") },
      { item: "b", title: prepareField("Porada"), boost: 5 },
    ];
    expect(searchIndex(boosted, "porada", 10).items).toEqual(["b", "a"]);
  });
});
