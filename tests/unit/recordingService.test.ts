import { describe, expect, it } from "vitest";
import { recordingService } from "../../src/services/recordingService";
import type { RecordingSession } from "../../src/models/types";

const baseSession = (): RecordingSession => ({
  id: "session-1",
  title: "Test",
  processName: "Process",
  systemType: "D365_CE",
  environmentName: "UAT",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  status: "recording",
  exportHistory: [],
  steps: [
    {
      id: "s1",
      stepNumber: 1,
      title: "Step 1",
      instruction: "Do one.",
      detectedActionType: "click",
      detectedElementLabel: "A",
      detectedElementRole: "button",
      pageTitle: "Page A",
      sanitisedUrl: "https://x",
      systemType: "D365_CE",
      timestamp: "2024-01-01T00:00:00.000Z",
      screenshotId: "i1",
      redactionRegions: [],
      notes: "",
      warnings: [],
      userEdited: false
    },
    {
      id: "s2",
      stepNumber: 2,
      title: "Step 2",
      instruction: "Do two.",
      detectedActionType: "click",
      detectedElementLabel: "B",
      detectedElementRole: "button",
      pageTitle: "Page B",
      sanitisedUrl: "https://y",
      systemType: "D365_CE",
      timestamp: "2024-01-01T00:00:00.000Z",
      screenshotId: "i2",
      redactionRegions: [],
      notes: "",
      warnings: [],
      userEdited: false
    }
  ]
});

describe("recordingService.deleteStep", () => {
  it("deletes the step and renumbers remaining steps", () => {
    const updated = recordingService.deleteStep(baseSession(), "s1");
    expect(updated.steps).toHaveLength(1);
    expect(updated.steps[0].id).toBe("s2");
    expect(updated.steps[0].stepNumber).toBe(1);
  });
});
