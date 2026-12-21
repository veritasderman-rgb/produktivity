import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOptinToken, verifyOptinToken } from "@/lib/optin";

const DAY = 24 * 60 * 60 * 1000;

function b64(obj: unknown) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

beforeEach(() => {
  vi.stubEnv("OPTIN_SECRET", "test-secret");
  vi.stubEnv("BREVO_API_KEY", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("createOptinToken / verifyOptinToken", () => {
  it("platný token se ověří a nese e-mail, jazyk i zdroj", () => {
    const token = createOptinToken("a@b.cz", "en", "kurz");
    expect(token).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(verifyOptinToken(token)).toEqual({
      ok: true,
      email: "a@b.cz",
      locale: "en",
      source: "kurz",
    });
  });

  it("pozměněný podpis je invalid", () => {
    const token = createOptinToken("a@b.cz", "cs", "web")!;
    const [body, mac] = token.split(".");
    const flipped = (mac[0] === "A" ? "B" : "A") + mac.slice(1);
    expect(verifyOptinToken(`${body}.${flipped}`)).toMatchObject({ ok: false, reason: "invalid" });
    expect(verifyOptinToken(`${body}.${mac.slice(1)}`)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("pozměněné tělo je invalid", () => {
    const token = createOptinToken("a@b.cz", "cs", "web")!;
    const mac = token.split(".")[1];
    const forged = b64({ e: "evil@x.cz", l: "cs", s: "web", x: Date.now() + DAY });
    expect(verifyOptinToken(`${forged}.${mac}`)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("token podepsaný jiným klíčem je invalid", () => {
    const token = createOptinToken("a@b.cz", "cs", "web");
    vi.stubEnv("OPTIN_SECRET", "jiny-klic");
    expect(verifyOptinToken(token)).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("prošlý token je expired se zachovaným jazykem a zdrojem", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T08:00:00Z"));
    const token = createOptinToken("a@b.cz", "en", "kurz");
    vi.setSystemTime(new Date("2026-05-09T08:00:00Z")); // +8 dní
    expect(verifyOptinToken(token)).toEqual({
      ok: false,
      reason: "expired",
      locale: "en",
      source: "kurz",
    });
  });

  it("token je platný ještě po šesti dnech", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T08:00:00Z"));
    const token = createOptinToken("a@b.cz", "cs", "web");
    vi.setSystemTime(new Date("2026-05-07T08:00:00Z"));
    expect(verifyOptinToken(token).ok).toBe(true);
  });

  it("null, prázdný řetězec a nesmysl jsou invalid", () => {
    expect(verifyOptinToken(null)).toMatchObject({ ok: false, reason: "invalid", locale: "cs" });
    expect(verifyOptinToken("")).toMatchObject({ ok: false, reason: "invalid" });
    expect(verifyOptinToken("bez-tecky")).toMatchObject({ ok: false, reason: "invalid" });
    expect(verifyOptinToken(".")).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("výchozí jazyk cs a zdroj web se zachovají", () => {
    const token = createOptinToken("a@b.cz", "cs", "web");
    expect(verifyOptinToken(token)).toMatchObject({ ok: true, locale: "cs", source: "web" });
  });
});

describe("klíč podpisu", () => {
  it("bez OPTIN_SECRET i BREVO_API_KEY createOptinToken vrací null a verify je invalid", () => {
    vi.stubEnv("OPTIN_SECRET", "");
    vi.stubEnv("BREVO_API_KEY", "");
    delete process.env.OPTIN_SECRET;
    delete process.env.BREVO_API_KEY;
    expect(createOptinToken("a@b.cz", "cs", "web")).toBeNull();
    expect(verifyOptinToken("a.b")).toMatchObject({ ok: false, reason: "invalid" });
  });

  it("použije BREVO_API_KEY, když chybí OPTIN_SECRET", () => {
    delete process.env.OPTIN_SECRET;
    vi.stubEnv("BREVO_API_KEY", "brevo-key");
    const token = createOptinToken("a@b.cz", "cs", "web");
    expect(token).not.toBeNull();
    expect(verifyOptinToken(token).ok).toBe(true);
  });
});
