import type { SystemType } from "../models/types";

const textFrom = (element: Element | null): string => element?.textContent?.trim() ?? "";

export const detectSystemTypeFromDom = (url: string): SystemType => {
  const lower = url.toLowerCase();
  if (lower.includes("operations.dynamics.com")) {
    return "D365_FINANCE";
  }
  if (lower.includes(".crm.dynamics.com") || lower.includes(".powerapps.com")) {
    return "D365_CE";
  }
  return "UNKNOWN";
};

export const detectFormName = (): string => {
  const selectors = [
    "[data-dyn-controlname='FormCaption']",
    "[data-id='header_title']",
    "h1[data-id]",
    "[role='heading']"
  ];
  for (const selector of selectors) {
    const match = document.querySelector(selector);
    const value = textFrom(match);
    if (value) {
      return value;
    }
  }
  return "";
};

export const getElementLabel = (el: Element | null): string => {
  if (!el) {
    return "";
  }
  const htmlEl = el as HTMLElement;
  const aria = htmlEl.getAttribute("aria-label");
  if (aria) {
    return aria.trim();
  }
  const labelledBy = htmlEl.getAttribute("aria-labelledby");
  if (labelledBy) {
    const ids = labelledBy.split(/\s+/);
    const label = ids
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
    if (label) {
      return label;
    }
  }
  if (htmlEl instanceof HTMLInputElement && htmlEl.id) {
    const label = document.querySelector(`label[for="${CSS.escape(htmlEl.id)}"]`)?.textContent?.trim();
    if (label) {
      return label;
    }
  }
  return htmlEl.innerText?.trim().slice(0, 120) ?? htmlEl.tagName.toLowerCase();
};
