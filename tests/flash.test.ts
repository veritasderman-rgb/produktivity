import { describe, expect, it } from "vitest";
import { numbersIn, rejectReason, tidy, unsupportedNumbers } from "@/lib/flash-check";
import { cleanUrl, extractArticle, parseFeed } from "@/lib/flash-feeds";
import { pragueInstant, slotsFor } from "@/lib/flash-schedule";
import type { FlashSource } from "@/lib/flash-sources";

const source: FlashSource = { name: "Test", url: "https://example.com/feed", kind: "vendor", type: "feed" };

describe("parseFeed", () => {
  it("čte RSS s CDATA a čistí sledovací parametry", () => {
    const [item] = parseFeed(
      `<rss><item><title><![CDATA[Claude &amp; Excel]]></title><link>https://example.com/a?utm_source=rss&amp;id=5#x</link>
       <pubDate>Tue, 22 Dec 2026 19:00:00 GMT</pubDate><description>&lt;p&gt;Popis&lt;/p&gt;</description></item></rss>`,
      source,
    );
    expect(item).toMatchObject({ title: "Claude & Excel", url: "https://example.com/a?id=5", summary: "Popis", sourceAt: "2026-12-22T19:00:00.000Z" });
  });

  it("v Atomu bere odkaz alternate, ne self", () => {
    const [item] = parseFeed(
      `<feed><entry><title>T</title><link rel="self" href="https://example.com/self"/><link rel="alternate" type="text/html" href="https://example.com/ok"/><published>2026-12-18T14:31:56-08:00</published></entry></feed>`,
      source,
    );
    expect(item.url).toBe("https://example.com/ok");
  });

  it("vynechá položky bez data a s cizím protokolem", () => {
    const xml = `<item><title>A</title><link>https://example.com/a</link></item>
      <item><title>B</title><link>javascript:alert(1)</link><pubDate>Tue, 22 Dec 2026 19:00:00 GMT</pubDate></item>`;
    expect(parseFeed(xml, source)).toEqual([]);
    expect(cleanUrl("není adresa")).toBeNull();
  });
});

describe("extractArticle", () => {
  it("vezme text článku bez skriptů a navigace", () => {
    const body = "Nová funkce je dostupná všem uživatelům. ".repeat(20);
    const text = extractArticle(`<nav><p>Menu</p></nav><article><script>zlo()</script><h1>Titulek</h1><p>${body}</p></article><footer><p>Patička</p></footer>`);
    expect(text).toContain("Titulek");
    expect(text).toContain("Nová funkce");
    expect(text).not.toMatch(/Menu|zlo|Patička/);
  });
});

describe("kontrola čísel", () => {
  it("srovná český a anglický zápis", () => {
    expect(numbersIn("1 500 a 2,5")).toEqual(["1500", "25"]);
    expect(unsupportedNumbers("Stojí 1 500 korun, o 13,5 % víc", "It costs 1,500 CZK, up 13.5%")).toEqual([]);
  });

  it("najde číslo, které ve zdroji není", () => {
    expect(unsupportedNumbers("Od ledna 30 dolarů", "From January $20")).toEqual(["30"]);
  });
});

describe("rejectReason", () => {
  const ok = {
    titleCs: "Gemini v Chromu umí uložit vlastní postup",
    textCs: "Google přidal do prohlížeče uložené postupy. Zatím fungují jen v angličtině a ve Spojených státech.",
    titleEn: "Gemini in Chrome can save your own workflow",
    textEn: "Google added saved workflows to the browser. For now they work only in English and in the United States.",
  };

  it("pustí zprávu v pořádku", () => expect(rejectReason(ok, "")).toBeNull());

  it.each([
    ["odkaz", { textCs: `${ok.textCs} Více na www.podvrh.cz` }],
    ["vykřičník", { titleCs: "Gemini v Chromu umí uložit postup!" }],
    ["zakázaný", { titleCs: "Revoluční Gemini v prohlížeči Chrome" }],
    ["číslo", { textCs: `${ok.textCs} Stojí 49 dolarů.` }],
    ["délka", { textEn: "Too short." }],
    ["česky", { textCs: ok.textEn }],
  ])("zastaví: %s", (reason, change) => {
    expect(rejectReason({ ...ok, ...change }, "")).toContain(reason);
  });

  it("nahradí pomlčku čárkou", () => expect(tidy("Claude — nově  i v Excelu")).toBe("Claude, nově i v Excelu"));
});

describe("slotsFor", () => {
  const morning = new Date("2026-12-23T04:20:00Z");
  const hours = (d: Date[]) => d.map((x) => x.toISOString().slice(11, 16));

  it("počítá český čas v zimě i v létě", () => {
    expect(pragueInstant("2026-12-23", 7 * 60).toISOString()).toBe("2026-12-23T06:00:00.000Z");
    expect(pragueInstant("2026-07-01", 7 * 60).toISOString()).toBe("2026-07-01T05:00:00.000Z");
  });

  it("málo zpráv rozprostře od 7 do 21 hodin", () => {
    expect(hours(slotsFor("2026-12-23", 3, morning))).toEqual(["06:00", "13:00", "20:00"]);
  });

  it("patnáct jde po hodině, víc po půlhodině, bez opakování", () => {
    const fifteen = slotsFor("2026-12-23", 15, morning);
    expect(hours(fifteen).every((h) => h.endsWith(":00"))).toBe(true);
    for (const n of [15, 16, 20, 29]) expect(new Set(hours(slotsFor("2026-12-23", n, morning))).size).toBe(n);
  });

  it("pozdní běh nepoužije časy, které už minuly, ani obsazené", () => {
    const late = new Date("2026-12-23T18:10:00Z");
    expect(hours(slotsFor("2026-12-23", 10, late))).toEqual(["18:30", "19:00", "19:30", "20:00"]);
    expect(hours(slotsFor("2026-12-23", 1, late, [new Date("2026-12-23T19:00:00Z")]))).toEqual(["20:00"]);
    expect(slotsFor("2026-12-23", 5, new Date("2026-12-23T21:00:00Z"))).toEqual([]);
  });
});
