import { describe, expect, it } from "vitest";
import { lastModifiedIso } from "@/lib/reviewed";

describe("lastModifiedIso", () => {
  it("u naplánovaného článku vrátí den vydání, ne starší revizi", () => {
    expect(lastModifiedIso({ date: "2027-01-20", updated: "2026-12-23" })).toBe("2027-01-20");
  });
  it("u revidovaného článku vrátí den revize", () => {
    expect(lastModifiedIso({ date: "2026-08-01", updated: "2026-12-23" })).toBe("2026-12-23");
  });
  it("když jedno datum chybí, vrátí druhé", () => {
    expect(lastModifiedIso({ date: "2026-08-01" })).toBe("2026-08-01");
    expect(lastModifiedIso({})).toBeUndefined();
  });
});
