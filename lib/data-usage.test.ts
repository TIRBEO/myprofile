import { beforeEach, describe, expect, it, vi } from "vitest";

/* The cookie and data-use screen shares the same pattern as the email
   preferences next door: one answer per read, a brief memory for remounts, and
   a `peek` a page can paint from before revalidating. These pin that the
   screen never invents a default and never asks twice for one answer. */

vi.mock("@/lib/api", () => ({ apiJson: vi.fn() }));

import { apiJson } from "@/lib/api";

const ACCOUNT_ANSWER = {
  personalised: true,
  shareWithPartners: false,
  analyticsCookies: true,
  marketingCookies: false,
};

async function load() {
  vi.resetModules();
  return import("./data-usage");
}

beforeEach(() => {
  (apiJson as ReturnType<typeof vi.fn>).mockReset();
});

describe("readDataUsage", () => {
  it("answers two callers of the same read with one request", async () => {
    const { readDataUsage } = await load();
    (apiJson as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true, ...ACCOUNT_ANSWER });

    const [a, b] = await Promise.all([readDataUsage(), readDataUsage()]);

    expect(apiJson).toHaveBeenCalledTimes(1);
    expect(a).toEqual(ACCOUNT_ANSWER);
    expect(b).toEqual(ACCOUNT_ANSWER);
  });

  it("offers the last answer to a remount and revalidates only when asked", async () => {
    const { peekDataUsage, readDataUsage } = await load();
    (apiJson as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ ok: true, ...ACCOUNT_ANSWER })
      .mockResolvedValueOnce({ ok: true, ...ACCOUNT_ANSWER, analyticsCookies: false });

    expect(peekDataUsage()).toBeNull();
    await readDataUsage();
    expect(peekDataUsage()).toEqual(ACCOUNT_ANSWER);

    const refreshed = await readDataUsage({ refresh: true });
    expect(apiJson).toHaveBeenCalledTimes(2);
    expect(refreshed.analyticsCookies).toBe(false);
    expect(peekDataUsage()?.analyticsCookies).toBe(false);
  });

  it("keeps the last answer through an offline refresh, then reconciles", async () => {
    const { peekDataUsage, readDataUsage } = await load();
    (apiJson as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: true, ...ACCOUNT_ANSWER });
    await readDataUsage();

    (apiJson as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("offline"));
    await expect(readDataUsage({ refresh: true })).rejects.toThrow("offline");
    expect(peekDataUsage()).toEqual(ACCOUNT_ANSWER);

    (apiJson as ReturnType<typeof vi.fn>).mockClear();
    expect(await readDataUsage()).toEqual(ACCOUNT_ANSWER);
    expect(apiJson).not.toHaveBeenCalled();

    (apiJson as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      ...ACCOUNT_ANSWER,
      analyticsCookies: false,
      marketingCookies: false,
    });
    expect(await readDataUsage({ refresh: true })).toEqual({
      ...ACCOUNT_ANSWER,
      analyticsCookies: false,
      marketingCookies: false,
    });
    expect(peekDataUsage()?.analyticsCookies).toBe(false);
  });

  it("leaves nothing behind after a failed read, so the next mount retries", async () => {
    const { peekDataUsage, readDataUsage } = await load();
    (apiJson as ReturnType<typeof vi.fn>)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ ok: true, ...ACCOUNT_ANSWER });

    await expect(readDataUsage()).rejects.toThrow("offline");
    expect(peekDataUsage()).toBeNull();
    expect(await readDataUsage()).toEqual(ACCOUNT_ANSWER);
  });
});

describe("saveDataUsage", () => {
  it("adopts the account's merged reply and drops the envelope", async () => {
    const { peekDataUsage, saveDataUsage } = await load();
    (apiJson as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      ...ACCOUNT_ANSWER,
      marketingCookies: true,
    });

    const saved = await saveDataUsage({ marketingCookies: true });

    expect(saved).toEqual({ ...ACCOUNT_ANSWER, marketingCookies: true });
    expect(peekDataUsage()).toEqual(saved);
    expect(saved).not.toHaveProperty("ok");
  });
});
