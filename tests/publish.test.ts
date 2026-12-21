import { afterEach, describe, expect, it, vi } from "vitest";
import { isPublished, publishedOnly, todayPrague } from "@/lib/publish";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("todayPrague", () => {
  it("vrací podvržené PUBLISH_TODAY", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-01");
    expect(todayPrague()).toBe("2026-05-01");
  });

  it("z PUBLISH_TODAY bere jen prvních 10 znaků", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-01T12:00:00Z");
    expect(todayPrague()).toBe("2026-05-01");
  });

  it("ignoruje nečitelné PUBLISH_TODAY a použije skutečné datum", () => {
    vi.stubEnv("PUBLISH_TODAY", "zítra");
    expect(todayPrague()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("počítá den v pražském čase, ne v UTC", () => {
    vi.stubEnv("PUBLISH_TODAY", "");
    vi.useFakeTimers();
    // 22:30 UTC v létě = 00:30 následujícího dne v Praze (CEST)
    vi.setSystemTime(new Date("2026-06-30T22:30:00Z"));
    expect(todayPrague()).toBe("2026-07-01");
  });
});

describe("isPublished", () => {
  it("minulé datum je venku", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    expect(isPublished("2026-05-09")).toBe(true);
  });

  it("dnešní datum je venku", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    expect(isPublished("2026-05-10")).toBe(true);
  });

  it("budoucí datum je skryté", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    expect(isPublished("2026-05-11")).toBe(false);
  });

  it("datum s časem se porovnává podle prvních 10 znaků", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    expect(isPublished("2026-05-10T23:59:00")).toBe(true);
    expect(isPublished("2026-05-11T00:00:00")).toBe(false);
  });

  it("SHOW_SCHEDULED=1 ukáže i budoucí", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    vi.stubEnv("SHOW_SCHEDULED", "1");
    expect(isPublished("2099-01-01")).toBe(true);
  });

  it("jiná hodnota SHOW_SCHEDULED nic neodkrývá", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    vi.stubEnv("SHOW_SCHEDULED", "0");
    expect(isPublished("2099-01-01")).toBe(false);
  });

  it("objekt Date (YAML datum bez uvozovek) se porovná jako řetězec", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    expect(isPublished(new Date("2026-05-09T00:00:00Z"))).toBe(true);
    expect(isPublished(new Date("2026-05-11T00:00:00Z"))).toBe(false);
    expect(isPublished(new Date("neplatné"))).toBe(true);
  });

  it("chybějící nebo nečitelné datum nic neskrývá", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    expect(isPublished(undefined)).toBe(true);
    expect(isPublished(null)).toBe(true);
    expect(isPublished("")).toBe(true);
    expect(isPublished("brzy")).toBe(true);
    expect(isPublished(20990101)).toBe(true);
  });
});

describe("publishedOnly", () => {
  it("odfiltruje budoucí položky a předá locale", () => {
    vi.stubEnv("PUBLISH_TODAY", "2026-05-10");
    const items = [{ id: 1, date: "2026-05-01" }, { id: 2, date: "2026-06-01" }, { id: 3 }];
    const getAll = vi.fn<(locale?: string) => typeof items>(() => items);
    const result = publishedOnly(getAll)("en");
    expect(result.map((r) => r.id)).toEqual([1, 3]);
    expect(getAll).toHaveBeenCalledWith("en");
  });
});

// Neplatné kalendářní datum (např. 2026-13-45) lib/publish.ts zatím nevaliduje – test se nepíše.
