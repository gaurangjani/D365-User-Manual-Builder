import type { RecordingSession } from "../models/types";
import type { ExportOptions } from "../models/exportOptions";
import { buildManualHeader } from "./manualTemplateService";

const escapeMarkdown = (value: string): string => value.replaceAll("\n", "  \n");

const defaultOptions: ExportOptions = {
  includeScreenshots: true,
  includeNotes: true,
  includeElement: true,
  includeRole: true,
  includeUrl: true
};

export const exportSessionToMarkdown = (
  session: RecordingSession,
  options: ExportOptions = defaultOptions
): string => {
  const header = buildManualHeader(session);
  const steps = session.steps
    .map((step) => {
      const warnings =
        step.warnings.length > 0
          ? `\n> ⚠️ ${step.warnings.map((w) => escapeMarkdown(w)).join("; ")}`
          : "";
      return [
        `## Step ${step.stepNumber}: ${escapeMarkdown(step.title)}`,
        "",
        escapeMarkdown(step.instruction),
        "",
        `- **Action:** ${step.detectedActionType}`,
        options.includeElement ? `- **Element:** ${step.detectedElementLabel || "-"}` : "",
        options.includeRole ? `- **Role:** ${step.detectedElementRole || "-"}` : "",
        `- **Page:** ${step.pageTitle || "-"}`,
        options.includeUrl ? `- **URL:** ${step.sanitisedUrl || "-"}` : "",
        `- **Timestamp:** ${new Date(step.timestamp).toLocaleString()}`,
        options.includeNotes && step.notes ? `- **Notes:** ${escapeMarkdown(step.notes)}` : "",
        warnings,
        ""
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return `${header}\n${steps}`.trim();
};
