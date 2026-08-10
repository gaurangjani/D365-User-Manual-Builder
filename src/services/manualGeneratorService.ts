import type {
  ExtensionSettings,
  ManualDraft,
  ManualSection,
  ManualStep,
  ManualVerbosityMode,
  RecordingSession,
  Step
} from "../models/types";
import { nowIso } from "../utils/dateUtils";
import { manualQualityService } from "./manualQualityService";

interface GroupedSteps {
  key: string;
  title: string;
  steps: Step[];
}

interface OpenAiChoiceMessage {
  content?: string | null;
}

interface OpenAiChoice {
  message?: OpenAiChoiceMessage;
}

interface OpenAiResponse {
  choices?: OpenAiChoice[];
}

const safeText = (value: string | undefined, fallback: string): string => {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : fallback;
};

const toSentenceCase = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) {
    return trimmed;
  }
  return `${trimmed[0].toUpperCase()}${trimmed.slice(1)}`;
};

const formatAction = (action: string): string => {
  switch (action) {
    case "click":
      return "review and choose";
    case "change":
      return "enter or update";
    case "keyboard":
      return "confirm and move forward";
    case "navigation":
      return "open and navigate";
    default:
      return "complete";
  }
};

const expectedOutcomeForStep = (step: Step): string =>
  `The ${safeText(step.detectedElementLabel, "selected record")} is updated and ready for the next task.`;

const whyForStep = (step: Step, processName: string): string =>
  `This keeps ${safeText(processName, "the process")} accurate before moving to the next activity on ${safeText(step.pageTitle, "the current page")}.`;

const buildManualStep = (step: Step, index: number, processName: string): ManualStep => {
  const target = safeText(step.detectedElementLabel, "the required field");
  const page = safeText(step.pageTitle, "the current workspace");
  const verb = formatAction(step.detectedActionType);
  const baseInstruction = `In ${page}, ${verb} ${target}.`;

  return {
    id: `manual-step-${step.id}`,
    stepNumber: index + 1,
    title: toSentenceCase(safeText(step.title, `Step ${index + 1}`)),
    purpose: `Complete ${target} correctly.`,
    instruction: baseInstruction,
    expectedOutcome: expectedOutcomeForStep(step),
    whyItMatters: whyForStep(step, processName),
    notes: safeText(step.notes, "No additional notes."),
    warnings: step.warnings,
    sourceStepIds: [step.id]
  };
};

const buildSectionTitle = (group: GroupedSteps): string => {
  if (group.title.trim()) {
    return group.title;
  }
  const firstLabel = group.steps[0]?.detectedElementLabel ?? "";
  return safeText(firstLabel, "Complete task");
};

const mapVerbosity = (mode: ManualVerbosityMode): { summarySuffix: string; includeTroubleshooting: boolean } => {
  switch (mode) {
    case "trainer":
      return {
        summarySuffix: "Include short coaching context for first-time users.",
        includeTroubleshooting: true
      };
    case "auditor":
      return {
        summarySuffix: "Keep traceability details explicit for compliance review.",
        includeTroubleshooting: true
      };
    default:
      return {
        summarySuffix: "Keep language concise and business-oriented.",
        includeTroubleshooting: false
      };
  }
};

const groupSteps = (session: RecordingSession): GroupedSteps[] => {
  const groups = new Map<string, GroupedSteps>();
  for (const step of session.steps) {
    const baseTitle = safeText(step.pageTitle, step.detectedElementLabel);
    const key = baseTitle.toLowerCase();
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        key,
        title: baseTitle,
        steps: [step]
      });
      continue;
    }
    existing.steps.push(step);
  }
  return Array.from(groups.values());
};

const buildTemplateDraft = (session: RecordingSession, mode: ManualVerbosityMode): ManualDraft => {
  const grouped = groupSteps(session);
  const verbosity = mapVerbosity(mode);
  const sections: ManualSection[] = grouped.map((group) => {
    const sectionTitle = buildSectionTitle(group);
    const steps = group.steps.map((step, index) => buildManualStep(step, index, session.processName));
    return {
      id: `manual-section-${group.key.replaceAll(/[^a-z0-9]+/gi, "-")}`,
      title: sectionTitle,
      summary: `This section explains how to complete "${sectionTitle}" in D365. ${verbosity.summarySuffix}`,
      purpose: `Help users complete ${sectionTitle} accurately.`,
      why: `${sectionTitle} is required so downstream records and approvals remain reliable.`,
      prerequisites: [
        "User has access to the required D365 workspace.",
        "Required master data and permissions are available."
      ],
      validation: "Review confirmation messages and ensure saved data appears as expected.",
      notes: group.steps
        .map((step) => step.notes.trim())
        .filter((note) => note.length > 0),
      troubleshooting: verbosity.includeTroubleshooting
        ? ["If values do not save, refresh the form and verify mandatory fields."]
        : [],
      steps
    };
  });

  const draft: ManualDraft = {
    version: 1,
    generatedAt: nowIso(),
    generatedWith: "template",
    verbosityMode: mode,
    qualityIssues: [],
    sections
  };
  draft.qualityIssues = manualQualityService.validateDraft(draft);
  return draft;
};

const buildAiPrompt = (session: RecordingSession, draft: ManualDraft): string => {
  const source = {
    title: session.title,
    processName: session.processName,
    systemType: session.systemType,
    environmentName: session.environmentName,
    verbosityMode: draft.verbosityMode,
    sections: draft.sections.map((section) => ({
      id: section.id,
      title: section.title,
      summary: section.summary,
      purpose: section.purpose,
      why: section.why,
      prerequisites: section.prerequisites,
      validation: section.validation,
      notes: section.notes,
      troubleshooting: section.troubleshooting,
      steps: section.steps.map((step) => ({
        id: step.id,
        stepNumber: step.stepNumber,
        title: step.title,
        purpose: step.purpose,
        instruction: step.instruction,
        expectedOutcome: step.expectedOutcome,
        whyItMatters: step.whyItMatters,
        notes: step.notes,
        warnings: step.warnings,
        sourceStepIds: step.sourceStepIds
      }))
    }))
  };

  return [
    "Rewrite this D365 user manual draft as a business-facing user manual.",
    "Do not output low-level automation script language.",
    "Rules:",
    "1. Keep JSON only. No markdown.",
    "2. Keep existing section ids and step ids.",
    "3. For each section include: title, summary, purpose, why, prerequisites, validation, notes, troubleshooting, steps.",
    "4. For each step include: id, stepNumber, title, purpose, instruction, expectedOutcome, whyItMatters, notes, warnings, sourceStepIds.",
    "5. Avoid coordinates, selectors, technical DOM terms.",
    "6. Ensure every section and step has clear why/purpose language.",
    "Input JSON:",
    JSON.stringify(source)
  ].join("\n");
};

const parseAiJson = (content: string): ManualSection[] => {
  const parsed = JSON.parse(content) as { sections?: ManualSection[] };
  if (!Array.isArray(parsed.sections)) {
    throw new Error("AI response is missing sections.");
  }
  return parsed.sections;
};

const aiRewriteDraft = async (
  session: RecordingSession,
  draft: ManualDraft,
  settings: ExtensionSettings
): Promise<ManualDraft> => {
  if (!settings.enableAiManualRewrite) {
    return draft;
  }
  if (!settings.openAiApiKey.trim()) {
    throw new Error("OpenAI API key is required when AI manual rewrite is enabled.");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.openAiApiKey.trim()}`
    },
    body: JSON.stringify({
      model: settings.openAiModel || "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You are a D365 documentation specialist. Return strict JSON only. Never include markdown fences."
        },
        {
          role: "user",
          content: buildAiPrompt(session, draft)
        }
      ]
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI manual rewrite failed: ${response.status} ${body}`);
  }

  const json = (await response.json()) as OpenAiResponse;
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI manual rewrite returned an empty response.");
  }

  const sections = parseAiJson(content);
  const rewritten: ManualDraft = {
    ...draft,
    generatedAt: nowIso(),
    generatedWith: "ai",
    sections
  };
  rewritten.qualityIssues = manualQualityService.validateDraft(rewritten);
  return rewritten;
};

export const manualGeneratorService = {
  async generateDraft(session: RecordingSession, settings: ExtensionSettings): Promise<ManualDraft> {
    const templateDraft = buildTemplateDraft(session, settings.manualVerbosityMode);
    try {
      const rewritten = await aiRewriteDraft(session, templateDraft, settings);
      return rewritten;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return {
        ...templateDraft,
        qualityIssues: [
          ...templateDraft.qualityIssues,
          `AI rewrite unavailable: ${reason}`
        ]
      };
    }
  },
  async regenerateSection(
    session: RecordingSession,
    sectionId: string,
    settings: ExtensionSettings
  ): Promise<ManualDraft> {
    const draft = await this.generateDraft(session, settings);
    const selected = draft.sections.find((section) => section.id === sectionId);
    if (!selected) {
      throw new Error("Section was not found for regeneration.");
    }
    const merged: ManualDraft = {
      ...draft,
      sections: (session.manualDraft?.sections ?? draft.sections).map((section) =>
        section.id === sectionId ? selected : section
      )
    };
    merged.qualityIssues = manualQualityService.validateDraft(merged);
    return merged;
  }
};
