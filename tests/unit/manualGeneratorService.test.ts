import { describe, expect, it } from "vitest";
import type { ExtensionSettings, RecordingSession, Step } from "../../src/models/types";
import { manualGeneratorService } from "../../src/services/manualGeneratorService";

const step = (id: string, label: string, pageTitle: string): Step => ({
  id,
  stepNumber: 1,
  title: `Select ${label}`,
  instruction: `Select ${label}.`,
  detectedActionType: "click",
  detectedElementLabel: label,
  detectedElementRole: "button",
  pageTitle,
  sanitisedUrl: "https://example.dynamics.com/",
  systemType: "D365_FINANCE",
  timestamp: "2026-01-01T00:00:00.000Z",
  screenshotId: `shot-${id}`,
  screenshotDataUrl: "",
  redactionRegions: [],
  annotations: [],
  notes: "",
  warnings: [],
  userEdited: false
});

const session = (steps: Step[]): RecordingSession => ({
  id: "s",
  title: "T",
  processName: "P",
  systemType: "D365_FINANCE",
  environmentName: "UAT",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  status: "completed",
  exportHistory: [],
  steps
});

describe("manual draft grouping", () => {
  it("keeps steps in recorded order even when the page title repeats later", async () => {
    // D365 keeps the same tab title while dialogs open and close, so "Dashboard" appears again.
    const draft = await manualGeneratorService.generateDraft(
      session([
        step("a", "Warehouse", "Dashboard"),
        step("b", "Cycle counting", "Work classes"),
        step("c", "Filter", "Dashboard"),
        step("d", "OK", "Dashboard")
      ]),
      { enableAiManualRewrite: false, pruneUnnecessarySteps: false, manualVerbosityMode: "standard" } as unknown as ExtensionSettings
    );
    const order = draft.sections.flatMap((section) => section.steps.flatMap((item) => item.sourceStepIds));
    expect(order).toEqual(["a", "b", "c", "d"]);
    expect(draft.sections).toHaveLength(3);
    expect(new Set(draft.sections.map((section) => section.id)).size).toBe(3);
  });
});
