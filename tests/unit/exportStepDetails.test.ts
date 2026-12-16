import { describe, expect, it } from "vitest";
import { getStepDetails } from "../../src/services/exportStepDetails";
import type { RecordingSession } from "../../src/models/types";

const session = {
  steps: [
    { id: "a", detectedElementLabel: "New", detectedElementRole: "button", sanitisedUrl: "https://x.dynamics.com/?mi=Warehouse" },
    { id: "b", detectedElementLabel: "New", detectedElementRole: "button", sanitisedUrl: "https://x.dynamics.com/?mi=Warehouse" }
  ]
} as unknown as RecordingSession;

const all = { includeScreenshots: true, includeNotes: true, includeElement: true, includeRole: true, includeUrl: true };

describe("getStepDetails", () => {
  it("returns element, role and URL, without duplicates", () => {
    expect(getStepDetails(session, ["a", "b"], all)).toEqual([
      { label: "Element", value: "New" },
      { label: "Role", value: "button" },
      { label: "URL", value: "https://x.dynamics.com/?mi=Warehouse" }
    ]);
  });

  it("returns only what the options allow", () => {
    const details = getStepDetails(session, ["a"], { ...all, includeElement: false, includeUrl: false });
    expect(details).toEqual([{ label: "Role", value: "button" }]);
    expect(getStepDetails(session, ["a"], { ...all, includeElement: false, includeRole: false, includeUrl: false })).toEqual([]);
  });
});
