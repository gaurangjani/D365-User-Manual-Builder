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
  includeUrlInExport: true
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

export const storageService = {
  async getSessions(): Promise<RecordingSession[]> {
    return getStorage<RecordingSession[]>(SESSIONS_KEY, []);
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
