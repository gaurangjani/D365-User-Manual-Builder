import { v4 as uuid } from "uuid";
import { exportSessionToDocxBlob } from "../services/exportDocxService";
import { exportSessionToHtml } from "../services/exportHtmlService";
import { exportSessionToMarkdown } from "../services/exportMarkdownService";
import { exportSessionToPdfBlob } from "../services/exportPdfService";
import { aiAuthService } from "../services/aiAuthService";
import { manualGeneratorService } from "../services/manualGeneratorService";
import { manualQualityService } from "../services/manualQualityService";
import { recordingService } from "../services/recordingService";
import { screenshotService } from "../services/screenshotService";
import { storageService } from "../services/storageService";
import { sanitiseUrl } from "../services/urlSanitisationService";
import { nowIso } from "../utils/dateUtils";
import type {
  CaptureContext,
  ExtensionSettings,
  ManualDraft,
  RecordingSession,
  Step,
  SystemType
} from "../models/types";
import type { ExportOptions } from "../models/exportOptions";

type Message =
  | {
      type: "CREATE_SESSION";
      payload: { title: string; processName: string; systemType: SystemType; environmentName: string };
    }
  | { type: "GET_CURRENT_SESSION" }
  | { type: "LIST_SESSIONS" }
  | { type: "START_RECORDING"; payload: { sessionId: string } }
  | { type: "PAUSE_RECORDING"; payload: { sessionId: string } }
  | { type: "RESUME_RECORDING"; payload: { sessionId: string } }
  | { type: "STOP_RECORDING"; payload: { sessionId: string } }
  | { type: "DELETE_SESSION"; payload: { sessionId: string } }
  | {
      type: "UPDATE_STEP";
      payload: {
        sessionId: string;
        stepId: string;
        title?: string;
        instruction?: string;
        notes?: string;
        screenshotDataUrl?: string;
        originalScreenshotDataUrl?: string;
        redactionRegions?: Step["redactionRegions"];
        annotations?: Step["annotations"];
      };
    }
  | {
      type: "UPDATE_MANUAL_DRAFT";
      payload: {
        sessionId: string;
        manualDraft: ManualDraft;
      };
    }
  | {
      type: "GENERATE_MANUAL_DRAFT";
      payload: {
        sessionId: string;
      };
    }
  | {
      type: "REGENERATE_MANUAL_SECTION";
      payload: {
        sessionId: string;
        sectionId: string;
      };
    }
  | {
      type: "DELETE_STEP";
      payload: {
        sessionId: string;
        stepId: string;
      };
    }
  | { type: "EXPORT_MARKDOWN"; payload: { sessionId: string } }
  | { type: "EXPORT_HTML"; payload: { sessionId: string } }
  | { type: "EXPORT_DOCX"; payload: { sessionId: string } }
  | { type: "EXPORT_PDF"; payload: { sessionId: string } }
  | { type: "INTERACTION_EVENT"; payload: CaptureContext }
  | { type: "AI_PROVIDER_LOGIN" }
  | { type: "AI_PROVIDER_LOGOUT" }
  | { type: "AI_TEST_PROVIDER_CONNECTION" };

let lastAutoCaptureKey = "";
let lastAutoCaptureAt = 0;
let autoCaptureQueue: Promise<void> = Promise.resolve();

const notifyContentScriptRecordingState = async (enabled: boolean): Promise<void> => {
  const settings = await storageService.getSettings();
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeTab = tabs[0];
  if (!activeTab?.id) {
    return;
  }
  try {
    await chrome.tabs.sendMessage(activeTab.id, {
      type: "SET_RECORDING_STATE",
      payload: { enabled, showBadge: settings.showRecordingBadge }
    });
  } catch {
    // Content script may not be available if user is outside D365 pages.
  }
};

const syncRecordingStateToActiveTab = async (): Promise<void> => {
  const sessions = await storageService.getSessions();
  const activeSessionId = await storageService.getActiveSessionId();
  const activeSession = sessions.find((item) => item.id === activeSessionId);
  const isRecording = activeSession?.status === "recording";
  await notifyContentScriptRecordingState(isRecording);
};

const getSessionById = (sessions: RecordingSession[], sessionId: string): RecordingSession => {
  const session = sessions.find((item) => item.id === sessionId);
  if (!session) {
    throw new Error("Recording session was not found.");
  }
  return session;
};

const persistSessionUpdate = async (
  sessions: RecordingSession[],
  updatedSession: RecordingSession
): Promise<RecordingSession> => {
  const updatedSessions = sessions.map((session) =>
    session.id === updatedSession.id ? updatedSession : session
  );
  await storageService.saveSessions(updatedSessions);
  return updatedSession;
};

const withExportHistory = (
  session: RecordingSession,
  format: "markdown" | "html" | "docx" | "pdf",
  fileName: string
): RecordingSession => ({
  ...session,
  status: "exported",
  updatedAt: nowIso(),
  exportHistory: [
    ...session.exportHistory,
    {
      id: uuid(),
      format,
      exportedAt: nowIso(),
      fileName
    }
  ]
});

const blobToDataUrl = async (blob: Blob): Promise<string> => {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return `data:${blob.type};base64,${btoa(binary)}`;
};

const downloadBlob = async (filename: string, blob: Blob): Promise<void> => {
  const dataUrl = await blobToDataUrl(blob);
  await chrome.downloads.download({
    url: dataUrl,
    filename,
    conflictAction: "uniquify",
    saveAs: true
  });
};

const downloadText = async (
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): Promise<void> => {
  const blob = new Blob([content], { type: mimeType });
  await downloadBlob(filename, blob);
};

const suggestTitle = (context: CaptureContext, stepNumber: number): string => {
  const action = context.detectedActionType ?? "action";
  const label = context.detectedElementLabel?.trim() || context.formName?.trim() || context.pageTitle;
  return `${action[0].toUpperCase()}${action.slice(1)} ${label || `Step ${stepNumber}`}`.trim();
};

const suggestInstruction = (context: CaptureContext): string => {
  const action = context.detectedActionType ?? "perform";
  const label = context.detectedElementLabel?.trim() || "the target control";
  return `Perform ${action} on ${label}.`;
};

const getExportOptionsFromSettings = (settings: ExtensionSettings): ExportOptions => ({
  includeScreenshots: true,
  includeNotes: true,
  includeElement: settings.includeElementInExport ?? true,
  includeRole: settings.includeRoleInExport ?? true,
  includeUrl: settings.includeUrlInExport ?? true
});

const upsertManualDraft = (session: RecordingSession, manualDraft: ManualDraft): RecordingSession => ({
  ...session,
  manualDraft: {
    ...manualDraft,
    qualityIssues: manualQualityService.validateDraft(manualDraft)
  },
  updatedAt: nowIso()
});

const resolveDraftSessionForExport = async (
  session: RecordingSession,
  settings: ExtensionSettings
): Promise<RecordingSession> => {
  if (settings.enableAiManualRewrite) {
    // AI-first policy: always try to regenerate latest AI draft before export.
    return upsertManualDraft(session, await manualGeneratorService.generateDraft(session, settings));
  }
  if (session.manualDraft) {
    return session;
  }
  return upsertManualDraft(session, await manualGeneratorService.generateDraft(session, settings));
};

// Draft generation can take many seconds. Save it against freshly read sessions so steps captured
// or edited while it ran are not overwritten by an older snapshot.
const saveDraftToLatestSession = async (
  sessionId: string,
  draft: ManualDraft
): Promise<RecordingSession> => {
  const latestSessions = await storageService.getSessions();
  const latest = getSessionById(latestSessions, sessionId);
  return persistSessionUpdate(latestSessions, upsertManualDraft(latest, draft));
};

const generateDraftAfterStop = async (sessionId: string): Promise<void> => {
  try {
    const settings = await storageService.getSettings();
    const snapshot = (await storageService.getSessions()).find((item) => item.id === sessionId);
    if (!snapshot) {
      return;
    }
    const draft = await manualGeneratorService.generateDraft(snapshot, settings);
    await saveDraftToLatestSession(sessionId, draft);
  } catch {
    // The user can still generate the draft manually from Review.
  }
};

const buildStep = (
  session: RecordingSession,
  context: CaptureContext,
  screenshotDataUrl: string,
  settings: ExtensionSettings,
  titleOverride?: string,
  instructionOverride?: string,
  captureWarning?: string
): Step => {
  const stepNumber = session.steps.length + 1;
  const suggestedTitle = settings.autoSuggestInstruction ? suggestTitle(context, stepNumber) : `Step ${stepNumber}`;
  const suggestedInstruction = settings.autoSuggestInstruction
    ? suggestInstruction(context)
    : `Capture the current state for step ${stepNumber}.`;
  return {
    id: uuid(),
    stepNumber,
    title: titleOverride?.trim() || suggestedTitle,
    instruction: instructionOverride?.trim() || suggestedInstruction,
    detectedActionType: context.detectedActionType ?? "unknown",
    detectedElementLabel: context.detectedElementLabel ?? "",
    detectedElementRole: context.detectedElementRole ?? "",
    pageTitle: [context.pageTitle, context.formName].map((part) => part?.trim()).filter(Boolean).join(" - "),
    sanitisedUrl: sanitiseUrl(context.pageUrl),
    systemType: context.systemType ?? session.systemType,
    timestamp: nowIso(),
    screenshotId: uuid(),
    ...(screenshotDataUrl ? { screenshotDataUrl } : {}),
    redactionRegions: [],
    annotations: [],
    notes: "",
    warnings: [...(context.warnings ?? []), ...(captureWarning ? [captureWarning] : [])],
    userEdited: false
  };
};

const autoCaptureFromInteraction = async (context: CaptureContext): Promise<void> => {
  const settings = await storageService.getSettings();
  if (!settings.assistedCapture) {
    return;
  }

  const sessions = await storageService.getSessions();
  const activeSessionId = await storageService.getActiveSessionId();
  if (!activeSessionId) {
    return;
  }
  const session = sessions.find((item) => item.id === activeSessionId);
  if (!session || session.status !== "recording") {
    return;
  }

  const eventKey = `${context.detectedActionType}|${context.detectedElementLabel}|${context.pageUrl ?? ""}`;
  const now = Date.now();
  if (eventKey === lastAutoCaptureKey && now - lastAutoCaptureAt < 500) {
    return;
  }
  lastAutoCaptureKey = eventKey;
  lastAutoCaptureAt = now;

  let screenshotDataUrl = "";
  let captureWarning = "";
  try {
    screenshotDataUrl = await screenshotService.captureActiveTab();
  } catch {
    // Chrome limits screenshots to about two per second; wait briefly and try once more.
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      screenshotDataUrl = await screenshotService.captureActiveTab();
    } catch {
      captureWarning = "Screenshot capture failed for this step; text capture was still recorded.";
    }
  }

  const step = buildStep(session, context, screenshotDataUrl, settings, undefined, undefined, captureWarning);
  const updated = recordingService.addStep(session, step);
  await persistSessionUpdate(sessions, updated);
};

const enqueueAutoCapture = (context: CaptureContext): Promise<void> => {
  autoCaptureQueue = autoCaptureQueue
    .catch(() => undefined)
    .then(() => autoCaptureFromInteraction(context));
  return autoCaptureQueue;
};

chrome.runtime.onInstalled.addListener(async () => {
  const sessions = await storageService.getSessions();
  if (!Array.isArray(sessions)) {
    await storageService.saveSessions([]);
  }
  await syncRecordingStateToActiveTab();
});

chrome.tabs.onActivated.addListener(() => {
  void syncRecordingStateToActiveTab();
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.status === "complete") {
    void syncRecordingStateToActiveTab();
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") {
    return;
  }
  if (changes.settings) {
    void syncRecordingStateToActiveTab();
  }
});

chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  const run = async (): Promise<void> => {
    if (message.type === "CREATE_SESSION") {
      const sessions = await storageService.getSessions();
      const session = recordingService.createSession(message.payload);
      await storageService.saveSessions([...sessions, session]);
      await storageService.setActiveSessionId(session.id);
      await notifyContentScriptRecordingState(false);
      sendResponse({ ok: true, session });
      return;
    }

    if (message.type === "LIST_SESSIONS") {
      const sessions = await storageService.getSessions();
      sendResponse({ ok: true, sessions });
      return;
    }

    if (message.type === "GET_CURRENT_SESSION") {
      const sessions = await storageService.getSessions();
      const activeSessionId = await storageService.getActiveSessionId();
      const session = sessions.find((item) => item.id === activeSessionId) ?? null;
      sendResponse({ ok: true, session });
      return;
    }

    if (message.type === "START_RECORDING") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const updated = recordingService.setStatus(session, "recording");
      await persistSessionUpdate(sessions, updated);
      await storageService.setActiveSessionId(updated.id);
      await notifyContentScriptRecordingState(true);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "PAUSE_RECORDING") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const updated = recordingService.setStatus(session, "paused");
      await persistSessionUpdate(sessions, updated);
      await notifyContentScriptRecordingState(false);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "RESUME_RECORDING") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const updated = recordingService.setStatus(session, "recording");
      await persistSessionUpdate(sessions, updated);
      await notifyContentScriptRecordingState(true);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "STOP_RECORDING") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      // Stop capturing immediately: persist the status and silence the page first.
      const completed = recordingService.setStatus(session, "completed");
      await persistSessionUpdate(sessions, completed);
      await notifyContentScriptRecordingState(false);
      sendResponse({ ok: true, session: completed });
      // Draft generation can take many seconds (AI call), so it runs after the stop has taken effect.
      void generateDraftAfterStop(completed.id);
      return;
    }

    if (message.type === "DELETE_SESSION") {
      const sessions = await storageService.getSessions();
      const activeSessionId = await storageService.getActiveSessionId();
      const deletedSession = sessions.find((item) => item.id === message.payload.sessionId);
      const remaining = sessions.filter((item) => item.id !== message.payload.sessionId);
      await storageService.saveSessions(remaining);
      if (activeSessionId === message.payload.sessionId) {
        await storageService.setActiveSessionId(remaining[0]?.id ?? null);
      }
      if (deletedSession?.status === "recording") {
        await notifyContentScriptRecordingState(false);
      } else {
        await syncRecordingStateToActiveTab();
      }
      sendResponse({ ok: true });
      return;
    }

    if (message.type === "INTERACTION_EVENT") {
      void enqueueAutoCapture(message.payload);
      sendResponse({ ok: true });
      return;
    }

    if (message.type === "AI_PROVIDER_LOGIN") {
      const settings = await storageService.getSettings();
      const result = await aiAuthService.login(settings);
      await storageService.saveSettings({
        ...settings,
        aiAuthMode: "provider_login",
        aiAccessToken: result.accessToken,
        aiAccessTokenExpiresAt: result.expiresAt
      });
      sendResponse({ ok: true, expiresAt: result.expiresAt });
      return;
    }

    if (message.type === "AI_PROVIDER_LOGOUT") {
      const settings = await storageService.getSettings();
      await storageService.saveSettings({
        ...settings,
        aiAccessToken: "",
        aiAccessTokenExpiresAt: ""
      });
      sendResponse({ ok: true });
      return;
    }

    if (message.type === "AI_TEST_PROVIDER_CONNECTION") {
      const settings = await storageService.getSettings();
      const messageText = await manualGeneratorService.testProviderConnection(settings);
      sendResponse({ ok: true, message: messageText });
      return;
    }

    if (message.type === "UPDATE_STEP") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const updated = recordingService.updateStep(session, message.payload.stepId, {
        title: message.payload.title,
        instruction: message.payload.instruction,
        notes: message.payload.notes,
        screenshotDataUrl: message.payload.screenshotDataUrl,
        originalScreenshotDataUrl: message.payload.originalScreenshotDataUrl,
        redactionRegions: message.payload.redactionRegions,
        annotations: message.payload.annotations
      });
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "UPDATE_MANUAL_DRAFT") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const updated = upsertManualDraft(session, message.payload.manualDraft);
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "GENERATE_MANUAL_DRAFT") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const settings = await storageService.getSettings();
      const draft = await manualGeneratorService.generateDraft(session, settings);
      const updated = await saveDraftToLatestSession(session.id, draft);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "REGENERATE_MANUAL_SECTION") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const settings = await storageService.getSettings();
      const draft = await manualGeneratorService.regenerateSection(
        session,
        message.payload.sectionId,
        settings
      );
      const updated = await saveDraftToLatestSession(session.id, draft);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "DELETE_STEP") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const updated = recordingService.deleteStep(session, message.payload.stepId);
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "EXPORT_MARKDOWN") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const settings = await storageService.getSettings();
      const draftSession = await resolveDraftSessionForExport(session, settings);
      const markdown = exportSessionToMarkdown(draftSession, getExportOptionsFromSettings(settings));
      const filename = `${session.title || "d365-manual"}.md`;
      await downloadText(filename, markdown, "text/markdown;charset=utf-8");
      const updated = withExportHistory(draftSession, "markdown", filename);
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "EXPORT_HTML") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const settings = await storageService.getSettings();
      const draftSession = await resolveDraftSessionForExport(session, settings);
      const html = exportSessionToHtml(draftSession, getExportOptionsFromSettings(settings));
      const filename = `${session.title || "d365-manual"}.html`;
      await downloadText(filename, html, "text/html;charset=utf-8");
      const updated = withExportHistory(draftSession, "html", filename);
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "EXPORT_DOCX") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const settings = await storageService.getSettings();
      const draftSession = await resolveDraftSessionForExport(session, settings);
      const blob = await exportSessionToDocxBlob(draftSession, getExportOptionsFromSettings(settings));
      const filename = `${session.title || "d365-manual"}.docx`;
      await downloadBlob(filename, blob);
      const updated = withExportHistory(draftSession, "docx", filename);
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }

    if (message.type === "EXPORT_PDF") {
      const sessions = await storageService.getSessions();
      const session = getSessionById(sessions, message.payload.sessionId);
      const settings = await storageService.getSettings();
      const draftSession = await resolveDraftSessionForExport(session, settings);
      const blob = await exportSessionToPdfBlob(draftSession, getExportOptionsFromSettings(settings));
      const filename = `${session.title || "d365-manual"}.pdf`;
      await downloadBlob(filename, blob);
      const updated = withExportHistory(draftSession, "pdf", filename);
      await persistSessionUpdate(sessions, updated);
      sendResponse({ ok: true, session: updated });
      return;
    }
  };

  run().catch((error) => {
    sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
  });

  return true;
});
