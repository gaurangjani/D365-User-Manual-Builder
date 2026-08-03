import { describe, expect, it } from "vitest";
import { sanitiseUrl } from "../../src/services/urlSanitisationService";

describe("sanitiseUrl", () => {
  it("removes query and hash", () => {
    const result = sanitiseUrl("https://org.crm.dynamics.com/main.aspx?appid=123#section");
    expect(result).toBe("https://org.crm.dynamics.com/main.aspx");
  });

  it("redacts guid values", () => {
    const result = sanitiseUrl(
      "https://host/path/9d18cb5a-4d3d-4764-8c7d-735f2052cbca/details?x=1"
    );
    expect(result).toContain("{id}");
  });
});
