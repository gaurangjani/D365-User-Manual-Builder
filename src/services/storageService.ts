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
  openAiApiKey: "",
  openAiModel: "gpt-4o-mini"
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
    return {
      ...defaultSettings,
      ...stored
    };
  },
  async saveSettings(settings: ExtensionSettings): Promise<void> {
    await setStorage(SETTINGS_KEY, settings);
  }
};
