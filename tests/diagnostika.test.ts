import { describe, expect, it } from "vitest";
import {
  AREAS,
  AREA_OPTION_MAX,
  DIAG_QUESTIONS,
  LEVELS_ORDER,
  LEVEL_INFO,
  LEVEL_TIPS,
  PROFESSION_TIPS,
  collectDiagTipSlugs,
  isLevel,
  recommendedPathId,
  recommendedTipSlugs,
  scoreDiag,
  DIAG_PATH_IDS,
  type Level,
} from "@/lib/diagnostika";

/** Pro každou otázku vybere možnost s největším součtem bodů pro danou úroveň. */
function bestFor(level: Level): number[] {
  return DIAG_QUESTIONS.map((q) => {
    let best = 0;
    q.options.forEach((o, i) => {
      if ((o.scores[level] ?? 0) > (q.options[best].scores[level] ?? 0)) best = i;
    });
    return best;
  });
}

describe("data dotazníku", () => {
  it("id otázek jsou unikátní", () => {
    const ids = DIAG_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("každá otázka má aspoň dvě možnosti s cs i en textem", () => {
    for (const q of DIAG_QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.label.cs).toBeTruthy();
      expect(q.label.en).toBeTruthy();
      for (const o of q.options) {
        expect(o.label.cs).toBeTruthy();
        expect(o.label.en).toBeTruthy();
      }
    }
  });

  it("body možností odkazují jen na úrovně 1–5 a jsou nezáporné", () => {
    for (const q of DIAG_QUESTIONS) {
      for (const o of q.options) {
        for (const [lvl, pts] of Object.entries(o.scores)) {
          expect(isLevel(Number(lvl))).toBe(true);
          expect(pts).toBeGreaterThanOrEqual(0);
        }
        expect(o.area).toBeGreaterThanOrEqual(0);
        expect(o.area).toBeLessThanOrEqual(AREA_OPTION_MAX);
      }
    }
  });

  it("oblasti otázek existují v AREAS a každá oblast má otázku", () => {
    const keys = new Set(AREAS.map((a) => a.key));
    const used = new Set<string>();
    for (const q of DIAG_QUESTIONS) {
      if (q.area) {
        expect(keys.has(q.area)).toBe(true);
        used.add(q.area);
      }
    }
    for (const k of keys) expect(used.has(k)).toBe(true);
  });

  it("každá úroveň má popis a jde na ni v dotazníku získat body", () => {
    for (const level of LEVELS_ORDER) {
      expect(LEVEL_INFO[level].level).toBe(level);
      const max = DIAG_QUESTIONS.reduce(
        (sum, q) => sum + Math.max(0, ...q.options.map((o) => o.scores[level] ?? 0)),
        0,
      );
      expect(max).toBeGreaterThan(0);
    }
  });
});

describe("scoreDiag", () => {
  const n = DIAG_QUESTIONS.length;

  it("prázdné odpovědi: úroveň 1, nulové body, oblasti 0 %", () => {
    const r = scoreDiag([]);
    expect(r.level).toBe(1);
    expect(Object.values(r.totals).every((t) => t === 0)).toBe(true);
    expect(Object.values(r.ratios).every((t) => t === 0)).toBe(true);
    expect(r.areas.every((a) => a.pct === 0)).toBe(true);
    expect(r.areas.map((a) => a.key)).toEqual(AREAS.map((a) => a.key));
  });

  it("samé null odpovědi dávají totéž co prázdné", () => {
    expect(scoreDiag(Array(n).fill(null))).toEqual(scoreDiag([]));
  });

  it("neexistující index odpovědi se ignoruje", () => {
    expect(scoreDiag(Array(n).fill(99))).toEqual(scoreDiag([]));
    expect(scoreDiag(Array(n).fill(-1))).toEqual(scoreDiag([]));
  });

  it("všechny odpovědi s maximem pro úroveň dají této úrovni podíl 1", () => {
    for (const level of LEVELS_ORDER) {
      const r = scoreDiag(bestFor(level));
      expect(r.ratios[level]).toBeCloseTo(1);
    }
  });

  it("nejvyšší odpovědi pro úroveň 5 vyhrají úrovní 5", () => {
    expect(scoreDiag(bestFor(5)).level).toBe(5);
  });

  it("nejnižší odpovědi (první možnosti) skončí na nižší úrovni než nejvyšší", () => {
    const low = scoreDiag(Array(n).fill(0)).level;
    expect(low).toBeLessThan(5);
  });

  it("podíly jsou v rozsahu 0–1 a oblasti v 0–100", () => {
    const r = scoreDiag(DIAG_QUESTIONS.map((q) => q.options.length - 1));
    for (const level of LEVELS_ORDER) {
      expect(r.ratios[level]).toBeGreaterThanOrEqual(0);
      expect(r.ratios[level]).toBeLessThanOrEqual(1);
    }
    for (const a of r.areas) {
      expect(a.pct).toBeGreaterThanOrEqual(0);
      expect(a.pct).toBeLessThanOrEqual(100);
    }
  });

  it("je deterministické", () => {
    const answers = DIAG_QUESTIONS.map((_, i) => i % 2);
    expect(scoreDiag(answers)).toEqual(scoreDiag(answers));
  });
});

describe("isLevel", () => {
  it("přijímá jen celá čísla 1–5", () => {
    expect([1, 2, 3, 4, 5].every(isLevel)).toBe(true);
    for (const x of [0, 6, -1, 2.5, NaN]) expect(isLevel(x)).toBe(false);
  });
});

describe("doporučení", () => {
  it("bez profese vrací základní trojici úrovně", () => {
    for (const level of LEVELS_ORDER) {
      expect(recommendedTipSlugs(level, null)).toEqual(LEVEL_TIPS[level].slice(0, 3));
    }
  });

  it("s profesí vloží profesní návod na druhé místo", () => {
    const r = recommendedTipSlugs(1, "manazer");
    expect(r).toEqual([LEVEL_TIPS[1][0], PROFESSION_TIPS.manazer.low, LEVEL_TIPS[1][1]]);
    expect(recommendedTipSlugs(4, "manazer")[1]).toBe(PROFESSION_TIPS.manazer.high);
  });

  it("výsledek má vždy až 3 unikátní slugy (i při duplicitě, např. vývojář na úrovni 5)", () => {
    for (const level of LEVELS_ORDER) {
      for (const prof of Object.keys(PROFESSION_TIPS) as (keyof typeof PROFESSION_TIPS)[]) {
        const r = recommendedTipSlugs(level, prof);
        expect(r).toHaveLength(3);
        expect(new Set(r).size).toBe(3);
      }
    }
  });

  it("collectDiagTipSlugs obsahuje všechny slugy z úrovní i profesí bez duplicit", () => {
    const all = collectDiagTipSlugs();
    expect(new Set(all).size).toBe(all.length);
    for (const level of LEVELS_ORDER) for (const s of LEVEL_TIPS[level]) expect(all).toContain(s);
    for (const p of Object.values(PROFESSION_TIPS)) {
      expect(all).toContain(p.low);
      expect(all).toContain(p.high);
    }
  });

  it("recommendedPathId: 1–2 začátečnická, výš podle profese, vždy známé id", () => {
    expect(recommendedPathId(1, "manazer")).toBe("prvnich-14-dni-s-ai");
    expect(recommendedPathId(2, null)).toBe("prvnich-14-dni-s-ai");
    expect(recommendedPathId(3, "manazer")).toBe("ai-ve-firme-od-pilotu-k-provozu");
    expect(recommendedPathId(4, "rodic")).toBe("klidnejsi-domacnost");
    expect(recommendedPathId(5, null)).toBe("data-bez-tabulkoveho-pekla");
    for (const level of LEVELS_ORDER) {
      expect(DIAG_PATH_IDS).toContain(recommendedPathId(level, null));
    }
  });
});
