import type { RecordingSession } from "../models/types";
import type { ExportOptions } from "../models/exportOptions";

export interface StepDetail {
  label: "Element" | "Role" | "URL";
  value: string;
}

const unique = (values: string[]): string[] => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

/**
 * Element, role and URL come from the recorded steps behind a manual step. They are returned only
 * when the matching export option is on, so the Options page checkboxes control what is exported.
 */
export const getStepDetails = (
  session: RecordingSession,
  sourceStepIds: string[],
  options: ExportOptions
): StepDetail[] => {
  const sources = sourceStepIds
    .map((id) => session.steps.find((step) => step.id === id))
    .filter((step): step is NonNullable<typeof step> => Boolean(step));
  const details: StepDetail[] = [];
  const add = (label: StepDetail["label"], values: string[]): void => {
    const joined = unique(values).join("; ");
    if (joined) {
      details.push({ label, value: joined });
    }
  };
  if (options.includeElement) {
    add("Element", sources.map((s) => s.detectedElementLabel));
  }
  if (options.includeRole) {
    add("Role", sources.map((s) => s.detectedElementRole));
  }
  if (options.includeUrl) {
    add("URL", sources.map((s) => s.sanitisedUrl));
  }
  return details;
};
