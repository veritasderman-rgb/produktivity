import { describe, expect, it } from "vitest";
import { isRateLimited } from "../lib/api-guard";

const req = (ip?: string) =>
  new Request("https://example.test", { headers: ip ? { "x-real-ip": ip } : {} });

describe("isRateLimited", () => {
  it("po vyčerpání limitu odmítne jen danou adresu a endpoint", () => {
    expect(isRateLimited(req("192.0.2.1"), "a", 2)).toBe(false);
    expect(isRateLimited(req("192.0.2.1"), "a", 2)).toBe(false);
    expect(isRateLimited(req("192.0.2.1"), "a", 2)).toBe(true);
    expect(isRateLimited(req("192.0.2.2"), "a", 2)).toBe(false);
    expect(isRateLimited(req("192.0.2.1"), "b", 2)).toBe(false);
  });

  it("po uplynutí okna zase pustí", () => {
    expect(isRateLimited(req("192.0.2.3"), "a", 1, 0)).toBe(false);
    expect(isRateLimited(req("192.0.2.3"), "a", 1, 0)).toBe(false);
  });
});
