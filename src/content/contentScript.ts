import {
  detectFormName,
  detectSystemTypeFromDom,
  getElementLabel,
  resolveClickTarget
} from "./d365ElementDetector";
import { findSensitiveWarnings } from "./sensitiveFieldDetector";
import type { ActionType } from "../models/types";

type LastInteraction = {
  actionType: ActionType;
  elementLabel: string;
  elementRole: string;
} | null;

let isRecording = false;
let showRecordingBadge = true;
let lastInteraction: LastInteraction = null;
let lastSentAt = 0;
let lastSentSignature = "";

const recordingBadgeId = "d365-manual-builder-recording-badge";

const getRole = (target: EventTarget | null): string => {
  const el = resolveClickTarget(target as Element | null) as HTMLElement | null;
  if (!el) {
    return "";
  }
  return el.getAttribute("role") || el.tagName.toLowerCase();
};

const updateLastInteraction = (target: EventTarget | null, actionType: ActionType): void => {
  if (!isRecording) {
    return;
  }
  const element = target as Element | null;
  const interaction = {
    actionType,
    elementLabel: getElementLabel(element),
    elementRole: getRole(target)
  };
  lastInteraction = interaction;

  // Only drop the same event firing twice for one user action (for example click then change on
  // the same control). A different control clicked quickly is a real step and must be kept.
  const now = Date.now();
  const signature = `${interaction.actionType}|${interaction.elementLabel}|${interaction.elementRole}`;
  if (signature === lastSentSignature && now - lastSentAt < 400) {
    return;
  }
  lastSentSignature = signature;
  lastSentAt = now;

  void chrome.runtime.sendMessage({
    type: "INTERACTION_EVENT",
    payload: {
      pageTitle: document.title,
      pageUrl: window.location.href,
      formName: detectFormName(),
      detectedActionType: interaction.actionType,
      detectedElementLabel: interaction.elementLabel,
      detectedElementRole: interaction.elementRole,
      systemType: detectSystemTypeFromDom(window.location.href),
      warnings: findSensitiveWarnings(interaction.elementLabel, interaction.elementRole)
    }
  });
};

const onClick = (event: MouseEvent): void => updateLastInteraction(event.target, "click");
const onChange = (event: Event): void => updateLastInteraction(event.target, "change");
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === "Enter" || event.key === "Tab") {
    updateLastInteraction(event.target, "keyboard");
  }
};

const ensureRecordingBadge = (): void => {
  let badge = document.getElementById(recordingBadgeId);
  if (!badge) {
    badge = document.createElement("div");
    badge.id = recordingBadgeId;
    badge.textContent = "D365 Manual Builder: Recording";
    Object.assign(badge.style, {
      position: "fixed",
      right: "12px",
      bottom: "12px",
      zIndex: "2147483647",
      padding: "8px 12px",
      borderRadius: "6px",
      background: "#b42318",
      color: "#fff",
      fontSize: "12px",
      fontFamily: "Segoe UI, Arial, sans-serif",
      boxShadow: "0 2px 8px rgba(0,0,0,0.3)"
    });
    document.body.appendChild(badge);
  }
  badge.style.display = isRecording && showRecordingBadge ? "block" : "none";
};

const setRecording = (enabled: boolean, showBadge = true): void => {
  isRecording = enabled;
  showRecordingBadge = showBadge;
  ensureRecordingBadge();
  if (!enabled) {
    lastInteraction = null;
  }
};

document.addEventListener("click", onClick, true);
document.addEventListener("change", onChange, true);
document.addEventListener("keydown", onKeydown, true);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "SET_RECORDING_STATE") {
    setRecording(Boolean(message.payload?.enabled), Boolean(message.payload?.showBadge ?? true));
    sendResponse({ ok: true });
    return;
  }

  if (message?.type === "GET_PAGE_CONTEXT") {
    const interaction = lastInteraction;
    const detectedElementLabel = interaction?.elementLabel ?? "";
    const detectedElementRole = interaction?.elementRole ?? "";

    sendResponse({
      pageTitle: document.title,
      pageUrl: window.location.href,
      formName: detectFormName(),
      detectedActionType: interaction?.actionType ?? "navigation",
      detectedElementLabel,
      detectedElementRole,
      systemType: detectSystemTypeFromDom(window.location.href),
      warnings: findSensitiveWarnings(detectedElementLabel, detectedElementRole)
    });
  }
});
