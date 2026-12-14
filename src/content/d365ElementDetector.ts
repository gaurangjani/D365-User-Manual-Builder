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

const isVisible = (element: Element): boolean => {
  const el = element as HTMLElement;
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
};

// D365 keeps hidden headings from earlier pages in the DOM, so only a heading that is actually
// on screen counts, and generic [role=heading] elements are not trusted at all.
export const detectFormName = (): string => {
  const selectors = ["[data-dyn-controlname='FormCaption']", "[data-id='header_title']", "h1[data-id]"];
  for (const selector of selectors) {
    for (const match of Array.from(document.querySelectorAll(selector))) {
      const value = textFrom(match);
      if (value && isVisible(match)) {
        return value;
      }
    }
  }
  return "";
};

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "select",
  "textarea",
  "label",
  "summary",
  "[role='button']",
  "[role='menuitem']",
  "[role='menuitemcheckbox']",
  "[role='tab']",
  "[role='treeitem']",
  "[role='option']",
  "[role='link']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='combobox']",
  "[role='switch']",
  "[role='row']",
  "[role='gridcell']",
  "[data-dyn-controlname]",
  "[data-dyn-role]"
].join(",");

const MAX_LABEL_LENGTH = 80;
const clean = (value: string | null | undefined): string => (value ?? "").replace(/\s+/g, " ").trim();

// A click usually lands on an inner span or icon. Walk up to the control the user meant, so the
// label is "Save" and not the text of a whole page region.
export const resolveClickTarget = (el: Element | null): Element | null => {
  if (!el) {
    return null;
  }
  return el.closest(INTERACTIVE_SELECTOR) ?? el;
};

// D365 F&O names controls like "WorkExceptionLog" or "SystemDefinedCloseButton".
const humaniseControlName = (name: string | null | undefined): string => {
  if (!name) {
    return "";
  }
  const words = name
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\bSystem Defined\b/i, "")
    .trim();
  if (!words || words.length > MAX_LABEL_LENGTH) {
    return "";
  }
  return `${words[0].toUpperCase()}${words.slice(1).toLowerCase()}`;
};

const shortText = (value: string): string => {
  const text = clean(value);
  if (!text) {
    return "";
  }
  if (text.length <= MAX_LABEL_LENGTH) {
    return text;
  }
  // Too long to be a control name: this is a container, not a button.
  return "";
};

export const getElementLabel = (target: Element | null): string => {
  const el = resolveClickTarget(target);
  if (!el) {
    return "";
  }
  const htmlEl = el as HTMLElement;
  const aria = clean(htmlEl.getAttribute("aria-label"));
  if (aria) {
    return aria.slice(0, MAX_LABEL_LENGTH);
  }
  const labelledBy = htmlEl.getAttribute("aria-labelledby");
  if (labelledBy) {
    const label = labelledBy
      .split(/\s+/)
      .map((id) => clean(document.getElementById(id)?.textContent))
      .filter(Boolean)
      .join(" ");
    if (label) {
      return label.slice(0, MAX_LABEL_LENGTH);
    }
  }
  if (htmlEl.id) {
    const forLabel = clean(document.querySelector(`label[for="${CSS.escape(htmlEl.id)}"]`)?.textContent);
    if (forLabel) {
      return forLabel.slice(0, MAX_LABEL_LENGTH);
    }
  }
  const title = clean(htmlEl.getAttribute("title"));
  if (title) {
    return title.slice(0, MAX_LABEL_LENGTH);
  }
  const placeholder = clean(htmlEl.getAttribute("placeholder"));
  if (placeholder && htmlEl instanceof HTMLInputElement) {
    return placeholder.slice(0, MAX_LABEL_LENGTH);
  }
  const own = shortText(htmlEl.innerText ?? htmlEl.textContent ?? "");
  if (own) {
    return own;
  }
  // A long block of text is not a control name, but its first line often is.
  const firstLine = clean((htmlEl.innerText ?? "").split("\n").find((line) => line.trim().length > 0));
  if (firstLine && firstLine.length <= MAX_LABEL_LENGTH) {
    return firstLine;
  }
  return humaniseControlName(htmlEl.closest("[data-dyn-controlname]")?.getAttribute("data-dyn-controlname"));
};
