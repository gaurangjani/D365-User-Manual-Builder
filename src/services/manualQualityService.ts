import type { ManualDraft, ManualSection, ManualStep } from "../models/types";

const hasValue = (value: string): boolean => value.trim().length > 0;

const scriptLikePattern =
  /\b(click|press|tab key|coordinate|selector|css|xpath|pixel|x\s*:\s*\d+|y\s*:\s*\d+)\b/i;

const validateStep = (step: ManualStep, sectionTitle: string): string[] => {
  const issues: string[] = [];

  if (!hasValue(step.purpose)) {
    issues.push(`Section "${sectionTitle}" step ${step.stepNumber} is missing purpose.`);
  }
  if (!hasValue(step.expectedOutcome)) {
    issues.push(`Section "${sectionTitle}" step ${step.stepNumber} is missing expected outcome.`);
  }
  if (!hasValue(step.whyItMatters)) {
    issues.push(`Section "${sectionTitle}" step ${step.stepNumber} is missing why-it-matters text.`);
  }
  if (scriptLikePattern.test(step.instruction)) {
    issues.push(`Section "${sectionTitle}" step ${step.stepNumber} uses script-like wording.`);
  }

  return issues;
};

const validateSection = (section: ManualSection): string[] => {
  const issues: string[] = [];
  if (!hasValue(section.purpose)) {
    issues.push(`Section "${section.title}" is missing purpose.`);
  }
  if (!hasValue(section.why)) {
    issues.push(`Section "${section.title}" is missing why text.`);
  }
  if (!hasValue(section.validation)) {
    issues.push(`Section "${section.title}" is missing validation criteria.`);
  }
  if (section.steps.length === 0) {
    issues.push(`Section "${section.title}" has no steps.`);
  }

  for (const step of section.steps) {
    issues.push(...validateStep(step, section.title));
  }

  return issues;
};

export const manualQualityService = {
  validateDraft(draft: ManualDraft): string[] {
    const issues: string[] = [];

    if (draft.sections.length === 0) {
      issues.push("Manual draft has no sections.");
    }
    for (const section of draft.sections) {
      issues.push(...validateSection(section));
    }

    return issues;
  }
};

