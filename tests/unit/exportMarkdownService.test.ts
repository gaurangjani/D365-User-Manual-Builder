import { describe, expect, it } from "vitest";
import type { RecordingSession } from "../../src/models/types";
import { exportSessionToMarkdown } from "../../src/services/exportMarkdownService";

const sample: RecordingSession = {
  id: "1",
  title: "Sample Manual",
  processName: "Create account",
  systemType: "D365_CE",
  environmentName: "UAT",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  status: "completed",
  exportHistory: [],
  steps: [
    {
      id: "s1",
      stepNumber: 1,
      title: "Open Accounts",
      instruction: "Open the Accounts area.",
      detectedActionType: "click",
      detectedElementLabel: "Accounts",
      detectedElementRole: "button",
      pageTitle: "Accounts",
      sanitisedUrl: "https://org.crm.dynamics.com/main.aspx",
      systemType: "D365_CE",
      timestamp: "2024-01-01T00:00:00.000Z",
      screenshotId: "shot1",
      screenshotDataUrl: "",
      redactionRegions: [],
      annotations: [],
      notes: "",
      warnings: [],
      userEdited: false
    }
  ]
};

describe("exportSessionToMarkdown", () => {
  it("creates markdown with steps", () => {
    const markdown = exportSessionToMarkdown(sample);
    expect(markdown).toContain("# Sample Manual");
    expect(markdown).toContain("## Step 1: Open Accounts");
    expect(markdown).toContain("Open the Accounts area.");
  });

  it("omits optional element role and url fields", () => {
    const markdown = exportSessionToMarkdown(sample, {
      includeScreenshots: true,
      includeNotes: true,
      includeElement: false,
      includeRole: false,
      includeUrl: false
    });
    expect(markdown).not.toContain("- **Element:**");
    expect(markdown).not.toContain("- **Role:**");
    expect(markdown).not.toContain("- **URL:**");
  });
});
