import type { RecordingSession, Step } from "../models/types";

export interface StepDetail {
  label: "Element" | "URL";
  value: string;
}

const unique = (values: string[]): string[] => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

const detailsFor = (sources: Step[], showUrl: boolean): StepDetail[] => {
  const details: StepDetail[] = [];
  const element = unique(sources.map((s) => s.detectedElementLabel)).join("; ");
  if (element) {
    details.push({ label: "Element", value: element });
  }
  if (showUrl) {
    const url = unique(sources.map((s) => s.sanitisedUrl)).join("; ");
    if (url) {
      details.push({ label: "URL", value: url });
    }
  }
  return details;
};

/**
 * Detail lines for a step of a generated manual. The element is shown on every step. The URL is
 * shown once, on the first step of the first section, because a Dynamics 365 session stays on the
 * same address for the whole process and repeating it adds nothing.
 */
export const getStepDetails = (
  session: RecordingSession,
  step: { id: string; sourceStepIds: string[] }
): StepDetail[] => {
  const sources = step.sourceStepIds
    .map((id) => session.steps.find((s) => s.id === id))
    .filter((s): s is Step => Boolean(s));
  const firstStepId = session.manualDraft?.sections?.[0]?.steps?.[0]?.id;
  return detailsFor(sources, step.id === firstStepId);
};

/** Same rules for the plain step list used when no manual draft exists. */
export const getRecordedStepDetails = (session: RecordingSession, step: Step): StepDetail[] =>
  detailsFor([step], session.steps[0]?.id === step.id);
