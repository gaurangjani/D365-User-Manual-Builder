import type { RecordingSession } from "../models/types";
import type { ExportOptions } from "../models/exportOptions";

export interface StepDetail {
  label: "Element" | "Role" | "URL";
  value: string;
}

// Recorded roles are raw accessibility roles or HTML tags ("treeitem", "textbox", "body").
// Readers of a manual need plain wording, and generic wrappers carry no information.
const ROLE_NAMES: Record<string, string> = {
  treeitem: "Navigation menu item",
  menuitem: "Menu item",
  menuitemcheckbox: "Menu item",
  button: "Button",
  a: "Link",
  link: "Link",
  textbox: "Text field",
  input: "Input field",
  textarea: "Text field",
  searchbox: "Search field",
  combobox: "Drop-down list",
  select: "Drop-down list",
  listbox: "List",
  option: "List option",
  listitem: "List item",
  checkbox: "Check box",
  radio: "Option button",
  switch: "Toggle",
  tab: "Tab",
  row: "Table row",
  gridcell: "Table cell",
  cell: "Table cell",
  columnheader: "Column header",
  label: "Label",
  summary: "Expandable section"
};
const GENERIC_ROLES = new Set(["body", "html", "presentation", "none", "generic", "div", "span", "main", "form", "document"]);

export const friendlyRole = (role: string): string => {
  const key = role.trim().toLowerCase();
  if (!key || GENERIC_ROLES.has(key)) {
    return "";
  }
  return ROLE_NAMES[key] ?? `${key[0].toUpperCase()}${key.slice(1)}`;
};

const unique = (values: string[]): string[] => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

/**
 * Element, role and URL come from the recorded steps behind a manual step. They are returned only
 * when the matching export option is on, so the Options page checkboxes control what is exported.
 */
export const getStepDetails = (
  session: RecordingSession,
  sourceStepIds: string[],
  options: ExportOptions
): StepDetail[] => {
  const sources = sourceStepIds
    .map((id) => session.steps.find((step) => step.id === id))
    .filter((step): step is NonNullable<typeof step> => Boolean(step));
  const details: StepDetail[] = [];
  const add = (label: StepDetail["label"], values: string[]): void => {
    const joined = unique(values).join("; ");
    if (joined) {
      details.push({ label, value: joined });
    }
  };
  if (options.includeElement) {
    add("Element", sources.map((s) => s.detectedElementLabel));
  }
  if (options.includeRole) {
    add("Role", sources.map((s) => friendlyRole(s.detectedElementRole)));
  }
  if (options.includeUrl) {
    add("URL", sources.map((s) => s.sanitisedUrl));
  }
  return details;
};
