import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/whats-new", () => ({
  feedBetween: vi.fn(() => [
    { kind: "novinka", slug: "a", path: "/a", title: "Článek", excerpt: "Perex", date: "2026-12-22" },
  ]),
}));

import { createCatchUpDraft, createDraft } from "@/lib/newsletter-draft";
import { feedBetween } from "@/lib/whats-new";

/** Falešné Brevo: vrací zadané kampaně podle stavu a zapisuje založené. */
function brevo(campaigns: Record<string, unknown[]> = {}, listStatus = 200) {
  const created: Record<string, unknown>[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/smtp/email")) return Response.json({});
      if (init?.method === "POST") {
        created.push(JSON.parse(String(init.body)));
        return Response.json({ id: 1 }, { status: 201 });
      }
      const status = new URL(url).searchParams.get("status") ?? "";
      return Response.json({ campaigns: campaigns[status] ?? [] }, { status: listStatus });
    }),
  );
  return created;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("BREVO_API_KEY", "x");
  vi.stubEnv("BREVO_LIST_ID", "6");
  vi.stubEnv("NEWSLETTER_AUTOSEND", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const STREDA = "2026-12-22T23:10:00Z"; // středa 0:10 v Praze
const CTVRTEK = "2026-12-23T23:10:00Z"; // čtvrtek 0:10 v Praze

describe("newsletter", () => {
  it("ve středu číslo naplánuje na čtvrtek 8:00", async () => {
    vi.setSystemTime(new Date(STREDA));
    const created = brevo();
    expect((await createDraft("cs", "2026-12-23")).status).toBe("scheduled");
    expect(created[0].scheduledAt).toBe("2026-12-24T08:00:00+01:00");
  });

  it("ve čtvrtek zmeškané číslo založí jen jako koncept se středečním obsahem", async () => {
    vi.setSystemTime(new Date(CTVRTEK));
    const created = brevo();
    expect((await createCatchUpDraft("cs", "2026-12-24")).status).toBe("created");
    expect(created).toHaveLength(1);
    expect(created[0]).not.toHaveProperty("scheduledAt");
    expect(created[0].name).toContain("2026-12-24");
    expect(feedBetween).toHaveBeenLastCalledWith("2026-12-17", "2026-12-23", "cs");
  });

  it.each(["draft", "queued", "suspended", "sent"])("ve čtvrtek nic nezaloží, když číslo existuje (%s)", async (status) => {
    vi.setSystemTime(new Date(CTVRTEK));
    const created = brevo({ [status]: [{ name: "Newsletter 2026-12-24 (CS, téma)", recipients: { lists: [6] } }] });
    expect((await createCatchUpDraft("cs", "2026-12-24")).status).toBe("skipped");
    expect(created).toHaveLength(0);
  });

  it("po čtvrtečním termínu nezakládá číslo na další týden", async () => {
    vi.setSystemTime(new Date("2026-12-24T09:00:00Z"));
    const created = brevo();
    expect((await createCatchUpDraft("cs", "2026-12-24")).status).toBe("skipped");
    expect(created).toHaveLength(0);
  });

  it("bez kontroly duplicit nic nezaloží", async () => {
    vi.setSystemTime(new Date(STREDA));
    const created = brevo({}, 500);
    expect((await createDraft("cs", "2026-12-23")).status).toBe("failed");
    expect(created).toHaveLength(0);
  });
});
