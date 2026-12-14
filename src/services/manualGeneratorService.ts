import type {
  AiProvider,
  ExtensionSettings,
  ManualDraft,
  ManualSection,
  ManualStep,
  ManualVerbosityMode,
  RecordingSession,
  RemovedStep,
  Step
} from "../models/types";
import { nowIso } from "../utils/dateUtils";
import { microsoftDocsService, type DocsReference } from "./microsoftDocsService";
import { manualQualityService } from "./manualQualityService";

interface GroupedSteps {
  key: string;
  title: string;
  steps: Step[];
}

interface GenerateOptions {
  temperature: number;
  regenerateSectionId?: string;
  pruneSteps?: boolean;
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

interface AnthropicContentItem {
  text?: string;
}

interface AnthropicResponse {
  content?: AnthropicContentItem[];
}

interface GeminiPart {
  text?: string;
}

interface GeminiCandidate {
  content?: {
    parts?: GeminiPart[];
  };
}

interface GeminiResponse {
  candidates?: GeminiCandidate[];
  output_text?: string;
}

interface RequestConfig {
  endpoint: string;
  headers: Record<string, string>;
  body: unknown;
}

const APP_TITLE = "D365 Manual Builder";
const APP_REFERER = "https://d365finance.uk";
const OPENCODE_SESSION_ID = crypto.randomUUID();

const DEFAULT_ENDPOINTS: Record<AiProvider, string> = {
  openai: "https://api.openai.com/v1/chat/completions",
  anthropic: "https://api.anthropic.com/v1/messages",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  google_gemini: "https://generativelanguage.googleapis.com/v1beta/interactions",
  opencode: "https://opencode.ai/zen/v1/chat/completions",
  microsoft_copilot: ""
};

const DEFAULT_MODELS: Record<AiProvider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
  openrouter: "openai/gpt-4o-mini",
  google_gemini: "gemini-1.5-flash",
  opencode: "gpt-4o-mini",
  microsoft_copilot: "gpt-4o-mini"
};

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
  const target = safeText(step.detectedElementLabel, "the highlighted item");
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

// Groups only CONSECUTIVE steps that share a page title, so the manual always follows the order in
// which the steps were recorded. D365 is a single-page app: the tab title often stays the same (or
// lags behind) while dialogs open and close, so merging non-adjacent steps by title would pull
// later steps ahead of earlier ones.
const groupSteps = (session: RecordingSession): GroupedSteps[] => {
  const groups: GroupedSteps[] = [];
  for (const step of session.steps) {
    const baseTitle = safeText(step.pageTitle, step.detectedElementLabel);
    const key = baseTitle.toLowerCase();
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.steps.push(step);
      continue;
    }
    groups.push({ key, title: baseTitle, steps: [step] });
  }
  return groups;
};

const isProtectedStep = (step: Step): boolean =>
  step.userEdited || step.notes.trim().length > 0 || step.warnings.length > 0;

const stepLabel = (step: Step): string =>
  safeText(step.title, safeText(step.detectedElementLabel, step.id));

// Rule-based pass: drops obvious recording noise without calling any AI provider.
const pruneObviousNoise = (session: RecordingSession): { session: RecordingSession; removed: RemovedStep[] } => {
  const kept: Step[] = [];
  const removed: RemovedStep[] = [];
  for (const step of session.steps) {
    const label = step.detectedElementLabel.trim().toLowerCase();
    const previous = kept[kept.length - 1];
    let reason = "";
    if (!isProtectedStep(step) && step.detectedActionType === "click") {
      if (
        label &&
        previous &&
        previous.detectedActionType === "click" &&
        previous.detectedElementLabel.trim().toLowerCase() === label &&
        previous.pageTitle === step.pageTitle
      ) {
        reason = "Repeated click on the same element";
      }
    }
    if (reason) {
      removed.push({ id: step.id, label: stepLabel(step), reason, removedBy: "rule" });
    } else {
      kept.push(step);
    }
  }
  // Never filter a recording down to nothing.
  if (kept.length === 0) {
    return { session, removed: [] };
  }
  return { session: { ...session, steps: kept }, removed };
};

const buildTemplateDraft = (session: RecordingSession, mode: ManualVerbosityMode): ManualDraft => {
  const grouped = groupSteps(session);
  const verbosity = mapVerbosity(mode);
  const sections: ManualSection[] = grouped.map((group, groupIndex) => {
    const sectionTitle = buildSectionTitle(group);
    const steps = group.steps.map((step, index) => buildManualStep(step, index, session.processName));
    return {
      id: `manual-section-${groupIndex + 1}-${group.key.replaceAll(/[^a-z0-9]+/gi, "-")}`,
      title: sectionTitle,
      summary: `This section explains how to complete "${sectionTitle}" in D365. ${verbosity.summarySuffix}`,
      purpose: `Help users complete ${sectionTitle} accurately.`,
      why: `${sectionTitle} is required so downstream records and approvals remain reliable.`,
      prerequisites: [
        "User has access to the required D365 workspace.",
        "Required master data and permissions are available."
      ],
      validation: "Review confirmation messages and ensure saved data appears as expected.",
      notes: group.steps.map((step) => step.notes.trim()).filter((note) => note.length > 0),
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

const parseSourceUrls = (value: string): string[] =>
  value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

const buildAiPrompt = (
  session: RecordingSession,
  draft: ManualDraft,
  settings: ExtensionSettings,
  options: GenerateOptions,
  references: DocsReference[] = []
): string => {
  const protectedIds = new Set(session.steps.filter(isProtectedStep).map((step) => `manual-step-${step.id}`));
  const pruneLines = options.pruneSteps
    ? [
        "P1. You may OMIT only steps that are clearly accidental noise: exact duplicate or repeated clicks, clicks on non-actionable areas (blank space, headings, labels), and focus/hover noise. When in doubt, KEEP the step.",
        "P2. Never omit a step marked protected:true. Never invent steps. Keep remaining steps in their original order.",
        "P3. Do not omit a step that opens a menu, dropdown, dialog or tab that a later step depends on.",
        "P4. Do not omit navigation steps (workspace, module, menu group, tile, tab or page names such as Setup, Warehouse or Settings). Users follow the manual by retracing these clicks. A navigation step is kept even when a later step reaches the same page, and especially when its name appears in the section title or the process name.",
        "P5. Each section must still read as a complete walkthrough: a reader starting from the home page must be able to reach the first remaining step using only the steps you keep. If omitting a step would break that path, keep it.",
        "P6. Omit steps sparingly. Typically only a small minority of steps are noise; if you are removing more than about a quarter of a section, re-check and restore anything that could be navigation."
      ]
    : [];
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
        sourceStepIds: step.sourceStepIds,
        ...(protectedIds.has(step.id) ? { protected: true } : {})
      }))
    }))
  };

  const docsUrls = parseSourceUrls(settings.microsoftDocsSources);
  const sourcePolicyLines =
    settings.microsoftDocsMode === "restrict"
      ? [
          "7. Use ONLY information present in the input JSON. You cannot open web pages, so do not claim to have read any documentation.",
          "8. Do not introduce guidance that is not supported by the input.",
          "9. If a claim is uncertain, keep wording neutral and avoid adding unsupported details.",
          docsUrls.length > 0 ? `Preferred documentation sources (for reference only): ${docsUrls.join(", ")}` : ""
        ].filter(Boolean)
      : settings.microsoftDocsMode === "fetch" && references.length > 0
        ? [
            "7. Microsoft Learn excerpts are provided below. Use them ONLY to make purpose, why, prerequisites, validation and troubleshooting wording accurate. Never add, remove or reorder steps because of them.",
            "8. Do not introduce guidance that is not supported by the input or the excerpts. If an excerpt is not clearly relevant, ignore it.",
            "9. Do not invent URLs and do not quote the excerpts at length.",
            `Microsoft Learn excerpts: ${JSON.stringify(references)}`
          ]
        : [];

  const regenerateLines = options.regenerateSectionId
    ? [
        `10. Regenerate section id "${options.regenerateSectionId}" with new wording and structure variations while preserving meaning.`,
        "11. Keep all other sections stable unless required for consistency."
      ]
    : [];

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
    "6a. Keep steps in EXACTLY the input order, within and across sections. Never reorder, merge, split or invent steps.",
    "6b. Each output step must have exactly one entry in sourceStepIds: the single recorded step it describes. Never reuse a sourceStepId, and never add a step (such as 'review the notice') that has no recorded source step.",
    "6c. Describe only what the step's own title and instruction state (the element that was clicked). Do not infer destinations, later steps or outcomes that are not in the input, and do not rewrite the target element's name.",
    "6d. Section titles in the input come from the browser tab title, which lags behind on single-page apps and can be wrong. Retitle each section to describe what its steps actually do, using the step names.",
    ...sourcePolicyLines,
    ...regenerateLines,
    ...pruneLines,
    "Input JSON:",
    JSON.stringify(source)
  ].join("\n");
};

const parseAiJson = (content: string): ManualSection[] => {
  const normalized = content
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const parsed = JSON.parse(normalized) as { sections?: ManualSection[] };
  if (!Array.isArray(parsed.sections)) {
    throw new Error("AI response is missing sections.");
  }
  return parsed.sections;
};

const getModel = (settings: ExtensionSettings): string =>
  settings.aiModel.trim() || DEFAULT_MODELS[settings.aiProvider];

const validateModelCompatibility = (provider: AiProvider, model: string): void => {
  const normalized = model.toLowerCase();
  if (provider === "openrouter" && normalized.includes("embed")) {
    throw new Error(
      "The selected OpenRouter model appears to be an embedding model. Choose a chat/instruct model for manual generation."
    );
  }
};

const getEndpoint = (settings: ExtensionSettings, model: string): string => {
  const configured = settings.aiEndpoint.trim();
  const fallback = DEFAULT_ENDPOINTS[settings.aiProvider];
  const endpoint = configured || fallback;
  if (!endpoint) {
    throw new Error("AI endpoint is required for the selected provider.");
  }
  return endpoint.replace("{model}", encodeURIComponent(model));
};

const getCredential = (settings: ExtensionSettings): string => {
  if (settings.aiAuthMode === "provider_login") {
    if (!settings.aiAccessToken.trim()) {
      throw new Error("Provider login token is missing. Sign in from Options.");
    }
    return settings.aiAccessToken.trim();
  }
  if (!settings.aiApiKey.trim()) {
    throw new Error("API key is required when AI auth mode is API key.");
  }
  return settings.aiApiKey.trim();
};

const buildOpenAiCompatibleConfig = (
  settings: ExtensionSettings,
  model: string,
  prompt: string,
  temperature: number
): RequestConfig => {
  const credential = getCredential(settings);
  const endpoint = getEndpoint(settings, model);
  return {
    endpoint,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${credential}`,
      // OpenCode Go/Zen routes requests by session and rejects calls without this header.
      ...(settings.aiProvider === "opencode" ? { "x-opencode-session": OPENCODE_SESSION_ID } : {})
    },
    body: {
      model,
      temperature,
      messages: [
        {
          role: "system",
          content:
            "You are a D365 documentation specialist. Return strict JSON only. Never include markdown fences."
        },
        {
          role: "user",
          content: prompt
        }
      ]
    }
  };
};

const buildOpenRouterConfig = (
  settings: ExtensionSettings,
  model: string,
  prompt: string,
  temperature: number
): RequestConfig => {
  const config = buildOpenAiCompatibleConfig(settings, model, prompt, temperature);
  const authValue = config.headers.Authorization;
  return {
    ...config,
    headers: {
      ...config.headers,
      // OpenRouter expects bearer auth and also supports provider attribution headers.
      Authorization: authValue,
      authorization: authValue,
      Authentication: authValue,
      "HTTP-Referer": APP_REFERER,
      "X-Title": APP_TITLE,
      "X-OpenRouter-Title": APP_TITLE
    }
  };
};

const createOpenRouterHeaders = (settings: ExtensionSettings): Record<string, string> => {
  const credential = getCredential(settings);
  const authValue = `Bearer ${credential}`;
  return {
    Authorization: authValue,
    authorization: authValue,
    "HTTP-Referer": APP_REFERER,
    "X-OpenRouter-Title": APP_TITLE
  };
};

const buildAnthropicConfig = (
  settings: ExtensionSettings,
  model: string,
  prompt: string,
  temperature: number
): RequestConfig => {
  const credential = getCredential(settings);
  const endpoint = getEndpoint(settings, model);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "anthropic-version": "2023-06-01"
  };
  if (settings.aiAuthMode === "provider_login") {
    headers.Authorization = `Bearer ${credential}`;
  } else {
    headers["x-api-key"] = credential;
  }

  return {
    endpoint,
    headers,
    body: {
      model,
      max_tokens: 4000,
      temperature,
      system: "You are a D365 documentation specialist. Return strict JSON only. Never include markdown fences.",
      messages: [{ role: "user", content: prompt }]
    }
  };
};

const buildGeminiConfig = (
  settings: ExtensionSettings,
  model: string,
  prompt: string,
  temperature: number
): RequestConfig => {
  const credential = getCredential(settings);
  const endpoint = getEndpoint(settings, model);
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  const useInteractions = endpoint.includes("/interactions");
  if (settings.aiAuthMode === "provider_login") {
    headers.Authorization = `Bearer ${credential}`;
  } else {
    headers["x-goog-api-key"] = credential;
  }
  return {
    endpoint,
    headers,
    body: useInteractions
      ? {
          model,
          system_instruction:
            "You are a D365 documentation specialist. Return strict JSON only. Never include markdown fences.",
          input: prompt,
          generation_config: {
            temperature
          }
        }
      : {
          contents: [
            {
              parts: [
                {
                  text:
                    "You are a D365 documentation specialist. Return strict JSON only. Never include markdown fences.\n\n" +
                    prompt
                }
              ]
            }
          ],
          generationConfig: {
            temperature
          }
        }
  };
};

const cleanFence = (value: string): string =>
  value
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

const extractJsonBlock = (value: string): string => {
  const cleaned = cleanFence(value);
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) {
    return cleaned;
  }
  return match[0];
};

const normalizeProviderJsonOutput = (value: string): string => {
  const candidate = extractJsonBlock(value);
  JSON.parse(candidate);
  return candidate;
};

const parseOpenAiLikeContent = (content: string): string => {
  const normalized = normalizeProviderJsonOutput(content);
  return normalized;
};

const parseAnthropicContent = (content: string): string => {
  const normalized = normalizeProviderJsonOutput(content);
  return normalized;
};

const parseGeminiContent = (content: string): string => {
  const normalized = normalizeProviderJsonOutput(content);
  return normalized;
};

const parseOpenAiResponse = async (response: Response): Promise<string> => {
  const json = (await response.json()) as OpenAiResponse;
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("AI provider returned empty content.");
  }
  return parseOpenAiLikeContent(content);
};

const parseAnthropicResponse = async (response: Response): Promise<string> => {
  const json = (await response.json()) as AnthropicResponse;
  const content = json.content?.[0]?.text;
  if (!content) {
    throw new Error("Anthropic returned empty content.");
  }
  return parseAnthropicContent(content);
};

const parseGeminiResponse = async (response: Response): Promise<string> => {
  const json = (await response.json()) as GeminiResponse;
  const outputText = typeof json.output_text === "string" ? json.output_text : "";
  const fallbackText =
    json.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  const content = outputText || fallbackText;
  if (!content) {
    throw new Error("Gemini returned empty content.");
  }
  return parseGeminiContent(content);
};

const readResponseContent = async (
  provider: AiProvider,
  response: Response
): Promise<string> => {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`AI provider request failed: ${response.status} ${body}`);
  }

  if (provider === "anthropic") {
    return parseAnthropicResponse(response);
  }

  if (provider === "google_gemini") {
    return parseGeminiResponse(response);
  }

  return parseOpenAiResponse(response);
};

const sourceIdOf = (step: ManualStep): string[] =>
  step.sourceStepIds?.length ? step.sourceStepIds : [step.id.replace(/^manual-step-/, "")];

// Rejects AI output that reorders, duplicates or invents steps, which would leave screenshots and
// descriptions out of step with what was actually recorded.
const assertAiKeptRecordedOrder = (draft: ManualDraft, aiSections: ManualSection[]): void => {
  const original = draft.sections.flatMap((section) => section.steps.flatMap(sourceIdOf));
  const originalIndex = new Map(original.map((id, index) => [id, index]));
  const seen = new Set<string>();
  let lastIndex = -1;
  for (const id of aiSections.flatMap((section) => section.steps.flatMap(sourceIdOf))) {
    const index = originalIndex.get(id);
    if (index === undefined) {
      throw new Error("AI added a step that was not recorded.");
    }
    if (seen.has(id)) {
      throw new Error("AI reused a recorded step more than once.");
    }
    if (index < lastIndex) {
      throw new Error("AI changed the order of the recorded steps.");
    }
    seen.add(id);
    lastIndex = index;
  }
};

// Works out which steps the AI dropped, enforces safety limits, and renumbers what is left.
const applyAiPruning = (
  draft: ManualDraft,
  aiSections: ManualSection[],
  session: RecordingSession
): { sections: ManualSection[]; removed: RemovedStep[] } => {
  const returned = new Set(aiSections.flatMap((section) => section.steps.flatMap(sourceIdOf)));
  const original = draft.sections.flatMap((section) => section.steps.flatMap(sourceIdOf));
  if (returned.size === 0) {
    throw new Error("AI removed every step.");
  }
  const sessionSteps = new Map(session.steps.map((step) => [step.id, step]));
  const removed: RemovedStep[] = [];
  for (const id of original) {
    if (returned.has(id)) {
      continue;
    }
    const step = sessionSteps.get(id);
    if (step && isProtectedStep(step)) {
      throw new Error("AI removed a step that you edited or annotated.");
    }
    removed.push({
      id,
      label: step ? stepLabel(step) : id,
      reason: "Judged unnecessary by AI",
      removedBy: "ai"
    });
  }
  if (removed.length > Math.ceil(original.length * 0.5)) {
    throw new Error(`AI removed ${removed.length} of ${original.length} steps, which is too many to trust.`);
  }
  const sections = aiSections
    .filter((section) => section.steps.length > 0)
    .map((section) => ({
      ...section,
      steps: section.steps.map((step, index) => ({ ...step, stepNumber: index + 1 }))
    }));
  return { sections, removed };
};

// Looks up Microsoft Learn for the whole process and for the first few sections.
const lookupReferences = async (
  session: RecordingSession,
  draft: ManualDraft,
  settings: ExtensionSettings
): Promise<DocsReference[]> => {
  if (!(await microsoftDocsService.hasAccess())) {
    throw new Error(
      "Microsoft Learn lookup is on, but access to learn.microsoft.com was not granted. Re-select it in Options."
    );
  }
  const prefixes = parseSourceUrls(settings.microsoftDocsSources);
  const base = session.systemType === "D365_CE" ? "Dynamics 365 customer engagement" : "Dynamics 365 finance and operations";
  const queries = [
    `${base} ${session.processName}`,
    ...draft.sections.slice(0, 4).map((section) => {
      const labels = section.steps.slice(0, 3).map((step) => step.title).join(" ");
      return `${base} ${labels}`;
    })
  ];
  const results = await Promise.all(queries.map((query) => microsoftDocsService.search(query, prefixes, 3)));
  const seen = new Set<string>();
  const unique: DocsReference[] = [];
  for (const item of results.flat()) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      unique.push(item);
    }
  }
  return unique.slice(0, 8);
};

const aiRewriteDraft = async (
  session: RecordingSession,
  draft: ManualDraft,
  settings: ExtensionSettings,
  options: GenerateOptions
): Promise<ManualDraft> => {
  if (!settings.enableAiManualRewrite) {
    return draft;
  }

  const references = settings.microsoftDocsMode === "fetch" ? await lookupReferences(session, draft, settings) : [];
  const prompt = buildAiPrompt(session, draft, settings, options, references);
  const content = await requestProviderText(settings, prompt, options);
  const parsedSections = parseAiJson(content);
  if (!options.regenerateSectionId) {
    assertAiKeptRecordedOrder(draft, parsedSections);
  }
  const { sections, removed } = options.pruneSteps
    ? applyAiPruning(draft, parsedSections, session)
    : { sections: parsedSections, removed: [] as RemovedStep[] };

  const rewritten: ManualDraft = {
    ...draft,
    generatedAt: nowIso(),
    generatedWith: "ai",
    removedSteps: [...(draft.removedSteps ?? []), ...removed],
    ...(references.length > 0
      ? { docsReferences: references.map((item) => ({ title: item.title, url: item.url })) }
      : {}),
    sections
  };
  rewritten.qualityIssues = manualQualityService.validateDraft(rewritten);
  return rewritten;
};

const requestProviderText = async (
  settings: ExtensionSettings,
  prompt: string,
  options: GenerateOptions
): Promise<string> => {
  const { config } = createRequestConfig(settings, prompt, options);
  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: config.headers,
    body: JSON.stringify(config.body)
  });
  return readResponseContent(settings.aiProvider, response);
};

const createRequestConfig = (
  settings: ExtensionSettings,
  prompt: string,
  options: GenerateOptions
): { config: RequestConfig; model: string } => {
  const model = getModel(settings);
  validateModelCompatibility(settings.aiProvider, model);
  if (settings.aiProvider === "openrouter") {
    return { config: buildOpenRouterConfig(settings, model, prompt, options.temperature), model };
  }
  if (settings.aiProvider === "anthropic") {
    return { config: buildAnthropicConfig(settings, model, prompt, options.temperature), model };
  }
  if (settings.aiProvider === "google_gemini") {
    return { config: buildGeminiConfig(settings, model, prompt, options.temperature), model };
  }
  return { config: buildOpenAiCompatibleConfig(settings, model, prompt, options.temperature), model };
};

export const manualGeneratorService = {
  getDefaultEndpoint(provider: AiProvider): string {
    return DEFAULT_ENDPOINTS[provider];
  },
  getDefaultModel(provider: AiProvider): string {
    return DEFAULT_MODELS[provider];
  },
  async testProviderConnection(settings: ExtensionSettings): Promise<string> {
    if (!settings.enableAiManualRewrite) {
      return "AI rewrite is disabled. Enable it to test provider connectivity.";
    }
    if (settings.aiProvider === "openrouter") {
      const response = await fetch("https://openrouter.ai/api/v1/models", {
        method: "GET",
        headers: createOpenRouterHeaders(settings)
      });
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`OpenRouter connection failed: ${response.status} ${body}`);
      }
      return "OpenRouter connection validated.";
    }
    const pingPrompt = [
      "Return exactly this JSON and nothing else:",
      '{"status":"ok","message":"provider connection validated"}'
    ].join("\n");
    const content = await requestProviderText(settings, pingPrompt, { temperature: 0 });
    const normalized = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "").trim();
    const parsed = JSON.parse(normalized) as { status?: string; message?: string };
    if (parsed.status !== "ok") {
      throw new Error("Provider responded, but payload was not in expected format.");
    }
    return parsed.message || "Provider connection validated.";
  },
  async generateDraft(session: RecordingSession, settings: ExtensionSettings): Promise<ManualDraft> {
    const prune = settings.pruneUnnecessarySteps;
    const filtered = prune ? pruneObviousNoise(session) : { session, removed: [] as RemovedStep[] };
    const templateDraft = buildTemplateDraft(filtered.session, settings.manualVerbosityMode);
    if (filtered.removed.length > 0) {
      templateDraft.removedSteps = filtered.removed;
    }
    try {
      const rewritten = await aiRewriteDraft(filtered.session, templateDraft, settings, {
        temperature: 0.2,
        pruneSteps: prune
      });
      return rewritten;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return {
        ...templateDraft,
        qualityIssues: [...templateDraft.qualityIssues, `AI rewrite unavailable: ${reason}`]
      };
    }
  },
  async regenerateSection(
    session: RecordingSession,
    sectionId: string,
    settings: ExtensionSettings
  ): Promise<ManualDraft> {
    const templateDraft = buildTemplateDraft(session, settings.manualVerbosityMode);
    const draft = await aiRewriteDraft(session, templateDraft, settings, {
      temperature: 0.45,
      regenerateSectionId: sectionId
    });
    const currentSections = session.manualDraft?.sections ?? draft.sections;
    const currentIndex = currentSections.findIndex((section) => section.id === sectionId);
    const selected =
      draft.sections.find((section) => section.id === sectionId) ??
      (currentIndex >= 0 ? draft.sections[currentIndex] : undefined);
    if (!selected && draft.sections.length === 0) {
      throw new Error("Regeneration returned no sections.");
    }
    const merged: ManualDraft = {
      ...draft,
      sections: currentSections.map((section, index) =>
        section.id === sectionId ? (selected ?? draft.sections[index] ?? section) : section
      )
    };
    merged.qualityIssues = manualQualityService.validateDraft(merged);
    return merged;
  }
};
