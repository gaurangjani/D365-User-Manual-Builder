import { afterEach, describe, expect, it, vi } from "vitest";
import { microsoftDocsService } from "../../src/services/microsoftDocsService";

const mockFetch = (body: unknown, ok = true): void => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok, json: async () => body })));
};

afterEach(() => vi.unstubAllGlobals());

describe("microsoftDocsService.search", () => {
  it("keeps only learn.microsoft.com results and trims descriptions", async () => {
    mockFetch({
      results: [
        { title: "Cycle counting", url: "https://learn.microsoft.com/en-us/dynamics365/x", description: "a".repeat(500) },
        { title: "Other site", url: "https://example.com/page", description: "no" }
      ]
    });
    const results = await microsoftDocsService.search("cycle counting");
    expect(results).toHaveLength(1);
    expect(results[0].description.length).toBe(300);
  });

  it("prefers configured URL prefixes when any match", async () => {
    mockFetch({
      results: [
        { title: "A", url: "https://learn.microsoft.com/en-us/power-platform/a", description: "" },
        { title: "B", url: "https://learn.microsoft.com/en-us/dynamics365/b", description: "" }
      ]
    });
    const results = await microsoftDocsService.search("x", ["https://learn.microsoft.com/en-us/dynamics365/"]);
    expect(results.map((item) => item.title)).toEqual(["B"]);
  });

  it("returns nothing instead of throwing when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await microsoftDocsService.search("x")).toEqual([]);
    mockFetch({}, false);
    expect(await microsoftDocsService.search("x")).toEqual([]);
  });
});
