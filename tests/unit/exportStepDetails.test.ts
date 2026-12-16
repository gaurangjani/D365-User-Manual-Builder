import { describe, expect, it } from "vitest";
import { getRecordedStepDetails, getStepDetails } from "../../src/services/exportStepDetails";
import type { RecordingSession } from "../../src/models/types";

const rec = (id: string, label: string) => ({
  id,
  detectedElementLabel: label,
  detectedElementRole: "treeitem",
  sanitisedUrl: "https://x.dynamics.com/"
});

const session = {
  steps: [rec("a", "Modules"), rec("b", "Setup"), rec("c", "Setup")],
  manualDraft: {
    sections: [
      { steps: [{ id: "m1", sourceStepIds: ["a"] }, { id: "m2", sourceStepIds: ["b", "c"] }] },
      { steps: [{ id: "m3", sourceStepIds: ["c"] }] }
    ]
  }
} as unknown as RecordingSession;

describe("getStepDetails", () => {
  it("shows the URL only on the first step of the first section", () => {
    expect(getStepDetails(session, { id: "m1", sourceStepIds: ["a"] })).toEqual([
      { label: "Element", value: "Modules" },
      { label: "URL", value: "https://x.dynamics.com/" }
    ]);
    expect(getStepDetails(session, { id: "m2", sourceStepIds: ["b", "c"] })).toEqual([
      { label: "Element", value: "Setup" }
    ]);
    expect(getStepDetails(session, { id: "m3", sourceStepIds: ["c"] })).toEqual([
      { label: "Element", value: "Setup" }
    ]);
  });

  it("never includes the role", () => {
    const labels = getStepDetails(session, { id: "m1", sourceStepIds: ["a"] }).map((d) => d.label);
    expect(labels).not.toContain("Role");
  });

  it("applies the same rule to the plain step list", () => {
    const [first, second] = session.steps;
    expect(getRecordedStepDetails(session, first).map((d) => d.label)).toEqual(["Element", "URL"]);
    expect(getRecordedStepDetails(session, second).map((d) => d.label)).toEqual(["Element"]);
  });
});
