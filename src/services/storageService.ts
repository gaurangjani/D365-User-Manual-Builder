import type { ExtensionSettings, RecordingSession } from "../models/types";

const SESSIONS_KEY = "recordingSessions";
const ACTIVE_SESSION_ID_KEY = "activeSessionId";
const SETTINGS_KEY = "settings";

const defaultSettings: ExtensionSettings = {
  assistedCapture: true,
  showRecordingBadge: true,
  autoSuggestInstruction: true,
  includeElementInExport: true,
  includeRoleInExport: true,
  includeUrlInExport: true,
  manualVerbosityMode: "end_user",
  enableAiManualRewrite: false,
  pruneUnnecessarySteps: true,
  aiProvider: "openai",
  aiAuthMode: "api_key",
  aiApiKey: "",
  aiAccessToken: "",
  aiAccessTokenExpiresAt: "",
  aiModel: "gpt-4o-mini",
  aiEndpoint: "https://api.openai.com/v1/chat/completions",
  googleClientId: "",
  googleScopes: "https://www.googleapis.com/auth/generative-language",
  microsoftClientId: "",
  microsoftTenantId: "common",
  microsoftScopes: "https://graph.microsoft.com/User.Read openid profile offline_access",
  microsoftDocsMode: "off",
  microsoftDocsSources: "https://learn.microsoft.com/dynamics365/"
};

const getStorage = <T>(key: string, fallback: T): Promise<T> =>
  new Promise((resolve) => {
    chrome.storage.local.get([key], (result) => resolve((result[key] as T) ?? fallback));
  });

const setStorage = <T>(key: string, value: T): Promise<void> =>
  new Promise((resolve, reject) => {
    chrome.storage.local.set({ [key]: value }, () => {
      const lastError = chrome.runtime.lastError;
      if (lastError) {
        reject(new Error(lastError.message));
        return;
      }
      resolve();
    });
  });

const normalizeSessions = (sessions: RecordingSession[]): { sessions: RecordingSession[]; changed: boolean } => {
  let changed = false;
  const normalized = sessions.map((session) => {
    let sessionChanged = !Array.isArray(session.steps);
    const steps = (session.steps ?? []).map((step, index) => {
      const originalScreenshotDataUrl =
        typeof step.originalScreenshotDataUrl === "string" && step.originalScreenshotDataUrl.length > 0
          ? step.originalScreenshotDataUrl
          : undefined;
      const deduplicatedOriginalScreenshotDataUrl =
        originalScreenshotDataUrl === step.screenshotDataUrl ? undefined : originalScreenshotDataUrl;
      const normalizedStep = {
        ...step,
        stepNumber: Number.isFinite(step.stepNumber) ? step.stepNumber : index + 1,
        redactionRegions: Array.isArray(step.redactionRegions) ? step.redactionRegions : [],
        annotations: Array.isArray(step.annotations) ? step.annotations : [],
        notes: typeof step.notes === "string" ? step.notes : "",
        warnings: Array.isArray(step.warnings) ? step.warnings : [],
        userEdited: typeof step.userEdited === "boolean" ? step.userEdited : false,
        originalScreenshotDataUrl: deduplicatedOriginalScreenshotDataUrl
      };
      if (
        normalizedStep.stepNumber !== step.stepNumber ||
        normalizedStep.redactionRegions !== step.redactionRegions ||
        normalizedStep.annotations !== step.annotations ||
        normalizedStep.notes !== step.notes ||
        normalizedStep.warnings !== step.warnings ||
        normalizedStep.userEdited !== step.userEdited ||
        normalizedStep.originalScreenshotDataUrl !== step.originalScreenshotDataUrl
      ) {
        sessionChanged = true;
      }
      return normalizedStep;
    });
    changed = changed || sessionChanged;

    return {
      ...session,
      manualDraft: session.manualDraft,
      steps
    };
  });

  return { sessions: normalized, changed };
};

export const storageService = {
  async getSessions(): Promise<RecordingSession[]> {
    const stored = await getStorage<RecordingSession[]>(SESSIONS_KEY, []);
    if (!Array.isArray(stored)) {
      await setStorage(SESSIONS_KEY, []);
      return [];
    }
    const normalized = normalizeSessions(stored);
    if (normalized.changed) {
      await setStorage(SESSIONS_KEY, normalized.sessions);
    }
    return normalized.sessions;
  },
  async saveSessions(sessions: RecordingSession[]): Promise<void> {
    await setStorage(SESSIONS_KEY, sessions);
  },
  async getActiveSessionId(): Promise<string | null> {
    return getStorage<string | null>(ACTIVE_SESSION_ID_KEY, null);
  },
  async setActiveSessionId(sessionId: string | null): Promise<void> {
    await setStorage(ACTIVE_SESSION_ID_KEY, sessionId);
  },
  async getSettings(): Promise<ExtensionSettings> {
    const stored = await getStorage<Partial<ExtensionSettings>>(SETTINGS_KEY, {});
    const legacyOpenAiApiKey = typeof stored.openAiApiKey === "string" ? stored.openAiApiKey : "";
    const legacyOpenAiModel = typeof stored.openAiModel === "string" ? stored.openAiModel : "";
    const aiApiKey = typeof stored.aiApiKey === "string" ? stored.aiApiKey : legacyOpenAiApiKey;
    const aiModel = typeof stored.aiModel === "string" ? stored.aiModel : legacyOpenAiModel;
    return {
      ...defaultSettings,
      ...stored,
      aiApiKey,
      aiModel: aiModel || defaultSettings.aiModel,
      aiAccessToken: typeof stored.aiAccessToken === "string" ? stored.aiAccessToken : "",
      aiAccessTokenExpiresAt:
        typeof stored.aiAccessTokenExpiresAt === "string" ? stored.aiAccessTokenExpiresAt : "",
      aiEndpoint:
        typeof stored.aiEndpoint === "string" && stored.aiEndpoint.trim().length > 0
          ? stored.aiEndpoint
          : defaultSettings.aiEndpoint,
      googleClientId: typeof stored.googleClientId === "string" ? stored.googleClientId : "",
      googleScopes:
        typeof stored.googleScopes === "string" && stored.googleScopes.trim().length > 0
          ? stored.googleScopes
          : defaultSettings.googleScopes,
      microsoftClientId: typeof stored.microsoftClientId === "string" ? stored.microsoftClientId : "",
      microsoftTenantId:
        typeof stored.microsoftTenantId === "string" && stored.microsoftTenantId.trim().length > 0
          ? stored.microsoftTenantId
          : defaultSettings.microsoftTenantId,
      microsoftScopes:
        typeof stored.microsoftScopes === "string" && stored.microsoftScopes.trim().length > 0
          ? stored.microsoftScopes
          : defaultSettings.microsoftScopes,
      // Older versions stored a boolean "restrict to Microsoft Docs" flag.
      microsoftDocsMode:
        stored.microsoftDocsMode === "off" ||
        stored.microsoftDocsMode === "restrict" ||
        stored.microsoftDocsMode === "fetch"
          ? stored.microsoftDocsMode
          : (stored as { enforceMicrosoftDocsOnly?: boolean }).enforceMicrosoftDocsOnly
            ? "restrict"
            : "off",
      microsoftDocsSources:
        typeof stored.microsoftDocsSources === "string" && stored.microsoftDocsSources.trim().length > 0
          ? stored.microsoftDocsSources
          : defaultSettings.microsoftDocsSources
    };
  },
  async saveSettings(settings: ExtensionSettings): Promise<void> {
    await setStorage(SETTINGS_KEY, settings);
  }
};
