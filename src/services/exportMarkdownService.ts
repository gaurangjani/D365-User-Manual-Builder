import type { RecordingSession } from "../models/types";
import { getStepDetails } from "./exportStepDetails";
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

  if (session.manualDraft?.sections?.length) {
    const sections = session.manualDraft.sections
      .map((section) => {
        const sectionSteps = section.steps
          .map((step) => {
            const warnings =
              step.warnings.length > 0
                ? `\n> ⚠️ ${step.warnings.map((warning) => escapeMarkdown(warning)).join("; ")}`
                : "";
            return [
              `### Step ${step.stepNumber}: ${escapeMarkdown(step.title)}`,
              "",
              `- **Purpose:** ${escapeMarkdown(step.purpose)}`,
              `- **Instruction:** ${escapeMarkdown(step.instruction)}`,
              `- **Expected outcome:** ${escapeMarkdown(step.expectedOutcome)}`,
              `- **Why it matters:** ${escapeMarkdown(step.whyItMatters)}`,
              ...getStepDetails(session, step.sourceStepIds, options).map(
                (detail) => `- **${detail.label}:** ${escapeMarkdown(detail.value)}`
              ),
              options.includeNotes ? `- **Notes:** ${escapeMarkdown(step.notes)}` : "",
              warnings,
              ""
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n");

        return [
          `## ${escapeMarkdown(section.title)}`,
          "",
          `- **Purpose:** ${escapeMarkdown(section.purpose)}`,
          `- **Why:** ${escapeMarkdown(section.why)}`,
          `- **Summary:** ${escapeMarkdown(section.summary)}`,
          `- **Prerequisites:** ${section.prerequisites.map((item) => escapeMarkdown(item)).join("; ") || "-"}`,
          `- **Validation:** ${escapeMarkdown(section.validation)}`,
          options.includeNotes && section.notes.length > 0
            ? `- **Section notes:** ${section.notes.map((item) => escapeMarkdown(item)).join("; ")}`
            : "",
          section.troubleshooting.length > 0
            ? `- **Troubleshooting:** ${section.troubleshooting
                .map((item) => escapeMarkdown(item))
                .join("; ")}`
            : "",
          "",
          sectionSteps
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n");

    return `${header}\n${sections}`.trim();
  }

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
