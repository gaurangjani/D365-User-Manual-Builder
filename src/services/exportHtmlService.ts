import type { RecordingSession } from "../models/types";
import type { ExportOptions } from "../models/exportOptions";

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const defaultOptions: ExportOptions = {
  includeScreenshots: true,
  includeNotes: true,
  includeElement: true,
  includeRole: true,
  includeUrl: true
};

export const exportSessionToHtml = (
  session: RecordingSession,
  options: ExportOptions = defaultOptions
): string => {
  const stepRows = session.steps
    .map((step) => {
      const imageHtml = options.includeScreenshots && step.screenshotDataUrl
        ? `<img src="${step.screenshotDataUrl}" alt="Step ${step.stepNumber}" style="max-width:100%; border:1px solid #d0d7de;" />`
        : "<em>No screenshot</em>";
      const elementRole = [options.includeElement ? step.detectedElementLabel || "-" : "", options.includeRole ? step.detectedElementRole || "-" : ""]
        .filter(Boolean)
        .join(" ");
      const elementLine = elementRole
        ? `<p><strong>Element/Role:</strong> ${escapeHtml(elementRole)}</p>`
        : "";
      const urlLine = options.includeUrl
        ? `<p><strong>URL:</strong> ${escapeHtml(step.sanitisedUrl || "-")}</p>`
        : "";
      const notesLine = options.includeNotes && step.notes
        ? `<p><strong>Notes:</strong> ${escapeHtml(step.notes)}</p>`
        : "";
      return `<section style="margin:0 0 24px;">
  <h2>Step ${step.stepNumber}: ${escapeHtml(step.title)}</h2>
  <p>${escapeHtml(step.instruction)}</p>
  ${elementLine}
  ${urlLine}
  ${notesLine}
  ${imageHtml}
</section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(session.title || "D365 Manual")}</title>
  </head>
  <body style="font-family:Segoe UI,Arial,sans-serif; margin:24px; line-height:1.5;">
    <h1>${escapeHtml(session.title || "D365 Process Manual")}</h1>
    <p><strong>Process:</strong> ${escapeHtml(session.processName || "-")}</p>
    <p><strong>System:</strong> ${escapeHtml(session.systemType)}</p>
    <p><strong>Environment:</strong> ${escapeHtml(session.environmentName || "-")}</p>
    <p><strong>Website:</strong> <a href="https://d365finance.uk">d365finance.uk</a></p>
    <hr />
    ${stepRows}
  </body>
</html>`;
};
