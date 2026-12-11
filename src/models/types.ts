export type SystemType = "D365_FINANCE" | "D365_CE" | "UNKNOWN";

export type SessionStatus =
  | "draft"
  | "recording"
  | "paused"
  | "completed"
  | "exported";

export type ActionType = "click" | "change" | "keyboard" | "navigation" | "unknown";

export interface RedactionRegion {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AnnotationType = "rectangle" | "ellipse" | "arrow";

export interface ScreenshotAnnotation {
  id: string;
  type: AnnotationType;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  strokeWidth: number;
}

export interface Screenshot {
  id: string;
  dataUrl: string;
  createdAt: string;
}

export interface Step {
  id: string;
  stepNumber: number;
  title: string;
  instruction: string;
  detectedActionType: ActionType;
  detectedElementLabel: string;
  detectedElementRole: string;
  pageTitle: string;
  sanitisedUrl: string;
  systemType: SystemType;
  timestamp: string;
  screenshotId: string;
  screenshotDataUrl?: string;
  originalScreenshotDataUrl?: string;
  screenshotBlobRef?: string;
  redactionRegions: RedactionRegion[];
  annotations: ScreenshotAnnotation[];
  notes: string;
  warnings: string[];
  userEdited: boolean;
}

export type ManualVerbosityMode = "end_user" | "trainer" | "auditor";
export type AiProvider =
  | "openai"
  | "anthropic"
  | "openrouter"
  | "google_gemini"
  | "opencode"
  | "microsoft_copilot";
export type AiAuthMode = "api_key" | "provider_login";

export interface ManualStep {
  id: string;
  stepNumber: number;
  title: string;
  purpose: string;
  instruction: string;
  expectedOutcome: string;
  whyItMatters: string;
  notes: string;
  warnings: string[];
  sourceStepIds: string[];
}

export interface ManualSection {
  id: string;
  title: string;
  summary: string;
  purpose: string;
  why: string;
  prerequisites: string[];
  validation: string;
  notes: string[];
  troubleshooting: string[];
  steps: ManualStep[];
}

export type MicrosoftDocsMode = "off" | "restrict" | "fetch";

export interface RemovedStep {
  id: string;
  label: string;
  reason: string;
  removedBy: "rule" | "ai";
}

export interface ManualDraft {
  version: number;
  generatedAt: string;
  generatedWith: "template" | "ai";
  verbosityMode: ManualVerbosityMode;
  qualityIssues: string[];
  removedSteps?: RemovedStep[];
  docsReferences?: { title: string; url: string }[];
  sections: ManualSection[];
}

export interface ExportRecord {
  id: string;
  format: "markdown" | "html" | "docx" | "pdf";
  exportedAt: string;
  fileName: string;
}

export interface RecordingSession {
  id: string;
  title: string;
  processName: string;
  systemType: SystemType;
  environmentName: string;
  createdAt: string;
  updatedAt: string;
  status: SessionStatus;
  steps: Step[];
  manualDraft?: ManualDraft;
  exportHistory: ExportRecord[];
}

export interface CaptureContext {
  pageTitle: string;
  pageUrl: string;
  formName?: string;
  detectedActionType?: ActionType;
  detectedElementLabel?: string;
  detectedElementRole?: string;
  warnings?: string[];
  systemType?: SystemType;
}

export interface ExtensionSettings {
  assistedCapture: boolean;
  showRecordingBadge: boolean;
  autoSuggestInstruction: boolean;
  includeElementInExport: boolean;
  includeRoleInExport: boolean;
  includeUrlInExport: boolean;
  manualVerbosityMode: ManualVerbosityMode;
  enableAiManualRewrite: boolean;
  pruneUnnecessarySteps: boolean;
  aiProvider: AiProvider;
  aiAuthMode: AiAuthMode;
  aiApiKey: string;
  aiAccessToken: string;
  aiAccessTokenExpiresAt: string;
  aiModel: string;
  aiEndpoint: string;
  googleClientId: string;
  googleScopes: string;
  microsoftClientId: string;
  microsoftTenantId: string;
  microsoftScopes: string;
  /** off: no docs use. restrict: wording instruction only. fetch: look up Microsoft Learn. */
  microsoftDocsMode: MicrosoftDocsMode;
  microsoftDocsSources: string;
  openAiApiKey?: string;
  openAiModel?: string;
}
