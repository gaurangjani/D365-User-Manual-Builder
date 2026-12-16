import type { RecordingSession } from "../models/types";
import { getStepDetails } from "./exportStepDetails";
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

const getManualStepScreenshot = (
  session: RecordingSession,
  sourceStepIds: string[]
): string => {
  for (const sourceStepId of sourceStepIds) {
    const sourceStep = session.steps.find((step) => step.id === sourceStepId);
    if (sourceStep?.screenshotDataUrl) {
      return sourceStep.screenshotDataUrl;
    }
  }
  return "";
};

export const exportSessionToHtml = (
  session: RecordingSession,
  options: ExportOptions = defaultOptions
): string => {
  if (session.manualDraft?.sections?.length) {
    const sectionRows = session.manualDraft.sections
      .map((section) => {
        const stepRows = section.steps
          .map((step) => {
            const screenshotDataUrl = getManualStepScreenshot(session, step.sourceStepIds);
            const imageHtml =
              options.includeScreenshots && screenshotDataUrl
                ? `<img src="${screenshotDataUrl}" alt="Step ${step.stepNumber}" style="max-width:100%; border:1px solid #d0d7de; border-radius:10px;" />`
                : "";
            const warnings =
              step.warnings.length > 0
                ? `<p><strong>Warnings:</strong> ${escapeHtml(step.warnings.join("; "))}</p>`
                : "";
            const notes = options.includeNotes
              ? `<p><strong>Notes:</strong> ${escapeHtml(step.notes)}</p>`
              : "";
            const details = getStepDetails(session, step.sourceStepIds, options)
              .map((detail) => `<p><strong>${detail.label}:</strong> ${escapeHtml(detail.value)}</p>`)
              .join("\n  ");
            return `<article class="step-card">
  <h3>Step ${step.stepNumber}: ${escapeHtml(step.title)}</h3>
  <p><strong>Purpose:</strong> ${escapeHtml(step.purpose)}</p>
  <p><strong>Instruction:</strong> ${escapeHtml(step.instruction)}</p>
  <p><strong>Expected outcome:</strong> ${escapeHtml(step.expectedOutcome)}</p>
  <p><strong>Why it matters:</strong> ${escapeHtml(step.whyItMatters)}</p>
  ${details}
  ${notes}
  ${warnings}
  ${imageHtml}
</article>`;
          })
          .join("\n");

        return `<section class="step-card">
  <h2>${escapeHtml(section.title)}</h2>
  <p><strong>Purpose:</strong> ${escapeHtml(section.purpose)}</p>
  <p><strong>Why:</strong> ${escapeHtml(section.why)}</p>
  <p><strong>Summary:</strong> ${escapeHtml(section.summary)}</p>
  <p><strong>Prerequisites:</strong> ${escapeHtml(section.prerequisites.join("; ") || "-")}</p>
  <p><strong>Validation:</strong> ${escapeHtml(section.validation)}</p>
  ${
    options.includeNotes && section.notes.length > 0
      ? `<p><strong>Section notes:</strong> ${escapeHtml(section.notes.join("; "))}</p>`
      : ""
  }
  ${
    section.troubleshooting.length > 0
      ? `<p><strong>Troubleshooting:</strong> ${escapeHtml(section.troubleshooting.join("; "))}</p>`
      : ""
  }
  ${stepRows}
</section>`;
      })
      .join("\n");

    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(session.title || "D365 Manual")}</title>
    <style>
      body { margin: 0; background: #f5f8ff; color: #1f2937; font-family: "Segoe UI", Arial, sans-serif; line-height: 1.6; }
      .page { max-width: 1040px; margin: 28px auto; padding: 0 18px 72px; }
      .hero, .step-card { background: #fff; border: 1px solid #d1d5db; border-radius: 12px; padding: 18px; margin-bottom: 16px; }
      h1 { margin-top: 0; }
      .export-footer { position: fixed; left: 0; right: 0; bottom: 0; padding: 10px 16px; text-align: center; font-size: 12px; color: #4b5563; background: rgba(255, 255, 255, 0.92); border-top: 1px solid #d1d5db; }
      a { color: #1d4ed8; }
    </style>
  </head>
  <body>
    <main class="page">
      <section class="hero">
        <h1>${escapeHtml(session.title || "D365 Process Manual")}</h1>
        <p><strong>Process:</strong> ${escapeHtml(session.processName || "-")}</p>
        <p><strong>System:</strong> ${escapeHtml(session.systemType)}</p>
        <p><strong>Environment:</strong> ${escapeHtml(session.environmentName || "-")}</p>
      </section>
      ${sectionRows}
    </main>
    <footer class="export-footer">
      Crafted with D365 Manual Builder by <a href="https://d365finance.uk">d365finance.uk</a>
    </footer>
  </body>
</html>`;
  }

  const stepRows = session.steps
    .map((step) => {
      const imageHtml = options.includeScreenshots && step.screenshotDataUrl
        ? `<img src="${step.screenshotDataUrl}" alt="Step ${step.stepNumber}" style="max-width:100%; border:1px solid #d0d7de; border-radius:10px;" />`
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
      return `<section class="step-card">
  <h2>Step ${step.stepNumber}: ${escapeHtml(step.title)}</h2>
  <p class="instruction">${escapeHtml(step.instruction)}</p>
  <div class="meta-grid">
    <p><strong>Action:</strong> ${escapeHtml(step.detectedActionType)}</p>
    <p><strong>Page:</strong> ${escapeHtml(step.pageTitle || "-")}</p>
    ${elementLine}
    ${urlLine}
    ${notesLine}
  </div>
  <div class="image-wrap">${imageHtml}</div>
</section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(session.title || "D365 Manual")}</title>
    <style>
      :root {
        --bg: #f5f8ff;
        --surface: #ffffff;
        --text: #1f2937;
        --muted: #4b5563;
        --border: #d1d5db;
        --accent: #1d4ed8;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: linear-gradient(180deg, #f8fbff 0%, var(--bg) 100%);
        color: var(--text);
        font-family: "Segoe UI", Arial, sans-serif;
        line-height: 1.6;
      }
      .page {
        max-width: 1040px;
        margin: 28px auto;
        padding: 0 18px 72px;
      }
      .hero {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 20px 22px;
        box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
        margin-bottom: 18px;
      }
      h1 {
        margin: 0 0 8px;
        color: #0f172a;
        font-size: 30px;
      }
      .subtitle {
        margin: 0;
        color: var(--muted);
      }
      .meta {
        margin-top: 14px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 8px 16px;
      }
      .meta p {
        margin: 0;
        color: #111827;
      }
      .brand-note {
        margin-top: 14px;
        color: var(--muted);
      }
      .step-card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 18px;
        margin: 0 0 16px;
        box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
      }
      .step-card h2 {
        margin: 0 0 8px;
        color: #0f172a;
      }
      .instruction {
        margin: 0 0 12px;
        color: #1f2937;
      }
      .meta-grid p {
        margin: 0 0 6px;
        color: #374151;
      }
      .image-wrap {
        margin-top: 10px;
      }
      a {
        color: var(--accent);
      }
      .export-footer {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        padding: 10px 16px;
        text-align: center;
        font-size: 12px;
        color: var(--muted);
        background: rgba(255, 255, 255, 0.92);
        border-top: 1px solid var(--border);
        backdrop-filter: blur(4px);
      }
    </style>
  </head>
  <body>
    <main class="page">
      <section class="hero">
        <h1>${escapeHtml(session.title || "D365 Process Manual")}</h1>
        <p class="subtitle">A step-by-step process guide generated from live D365 capture.</p>
        <div class="meta">
          <p><strong>Process:</strong> ${escapeHtml(session.processName || "-")}</p>
          <p><strong>System:</strong> ${escapeHtml(session.systemType)}</p>
          <p><strong>Environment:</strong> ${escapeHtml(session.environmentName || "-")}</p>
        </div>
        <p class="brand-note">Crafted with D365 Manual Builder by <a href="https://d365finance.uk">d365finance.uk</a></p>
      </section>
      ${stepRows}
    </main>
    <footer class="export-footer">
      Crafted with D365 Manual Builder by <a href="https://d365finance.uk">d365finance.uk</a>
    </footer>
  </body>
</html>`;
};
