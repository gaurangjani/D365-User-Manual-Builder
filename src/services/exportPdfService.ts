import jsPDF from "jspdf";
import type { RecordingSession } from "../models/types";
import type { ExportOptions } from "../models/exportOptions";

const pageWidth = 210;
const margin = 14;
const contentWidth = pageWidth - margin * 2;
const defaultOptions: ExportOptions = {
  includeScreenshots: true,
  includeNotes: true,
  includeElement: true,
  includeRole: true,
  includeUrl: true
};

const addWrappedText = (doc: jsPDF, text: string, y: number): number => {
  const lines = doc.splitTextToSize(text, contentWidth);
  doc.text(lines, margin, y);
  return y + lines.length * 6;
};

const addBrandedFooter = (doc: jsPDF): void => {
  const footerPrefix = "Crafted with D365 Manual Builder by ";
  const footerLink = "d365finance.uk";
  const y = 290;
  const prefixWidth = doc.getTextWidth(footerPrefix);
  const linkWidth = doc.getTextWidth(footerLink);
  const startX = (pageWidth - (prefixWidth + linkWidth)) / 2;

  doc.setFontSize(9);
  doc.setTextColor(89, 99, 110);
  doc.text(footerPrefix, startX, y);
  doc.setTextColor(37, 99, 235);
  doc.textWithLink(footerLink, startX + prefixWidth, y, { url: "https://d365finance.uk" });
  doc.setTextColor(31, 35, 40);
};

export const exportSessionToPdfBlob = async (
  session: RecordingSession,
  options: ExportOptions = defaultOptions
): Promise<Blob> => {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 16;

  doc.setFontSize(16);
  doc.text(session.title || "D365 Process Manual", margin, y);
  y += 8;

  doc.setFontSize(10);
  y = addWrappedText(doc, `Process: ${session.processName || "-"}`, y);
  y = addWrappedText(doc, `System: ${session.systemType}`, y);
  y = addWrappedText(doc, `Environment: ${session.environmentName || "-"}`, y + 2);

  if (session.manualDraft?.sections?.length) {
    for (const section of session.manualDraft.sections) {
      if (y > 250) {
        doc.addPage();
        y = 16;
      }

      doc.setFontSize(13);
      y = addWrappedText(doc, section.title, y + 4);
      doc.setFontSize(10);
      y = addWrappedText(doc, `Purpose: ${section.purpose}`, y);
      y = addWrappedText(doc, `Why: ${section.why}`, y);
      y = addWrappedText(doc, `Summary: ${section.summary}`, y);
      y = addWrappedText(doc, `Prerequisites: ${section.prerequisites.join("; ") || "-"}`, y);
      y = addWrappedText(doc, `Validation: ${section.validation}`, y);
      if (options.includeNotes && section.notes.length > 0) {
        y = addWrappedText(doc, `Section notes: ${section.notes.join("; ")}`, y);
      }

      for (const step of section.steps) {
        if (y > 250) {
          doc.addPage();
          y = 16;
        }
        doc.setFontSize(11);
        y = addWrappedText(doc, `Step ${step.stepNumber}: ${step.title}`, y + 3);
        doc.setFontSize(10);
        y = addWrappedText(doc, `Purpose: ${step.purpose}`, y);
        y = addWrappedText(doc, `Instruction: ${step.instruction}`, y);
        y = addWrappedText(doc, `Expected outcome: ${step.expectedOutcome}`, y);
        y = addWrappedText(doc, `Why it matters: ${step.whyItMatters}`, y);
        if (options.includeNotes) {
          y = addWrappedText(doc, `Notes: ${step.notes}`, y);
        }
        if (step.warnings.length > 0) {
          y = addWrappedText(doc, `Warnings: ${step.warnings.join("; ")}`, y);
        }
        y += 2;
      }
    }
  } else {
    for (const step of session.steps) {
      if (y > 250) {
        doc.addPage();
        y = 16;
      }

      doc.setFontSize(12);
      y = addWrappedText(doc, `Step ${step.stepNumber}: ${step.title}`, y + 4);

      doc.setFontSize(10);
      y = addWrappedText(doc, step.instruction, y + 1);
      if (options.includeElement || options.includeRole) {
        const elementParts = [
          options.includeElement ? `Element: ${step.detectedElementLabel || "-"}` : "",
          options.includeRole ? `Role: ${step.detectedElementRole || "-"}` : ""
        ].filter(Boolean);
        y = addWrappedText(doc, elementParts.join(" | "), y);
      }
      if (options.includeUrl) {
        y = addWrappedText(doc, `URL: ${step.sanitisedUrl || "-"}`, y);
      }
      if (options.includeNotes && step.notes.trim()) {
        y = addWrappedText(doc, `Notes: ${step.notes}`, y);
      }

      if (options.includeScreenshots && step.screenshotDataUrl?.startsWith("data:image") && y < 240) {
        try {
          const props = doc.getImageProperties(step.screenshotDataUrl);
          const ratio = props.width > 0 ? props.height / props.width : 0.5625;
          const targetWidth = contentWidth;
          const targetHeight = Math.min(120, Math.max(50, targetWidth * ratio));

          if (y + targetHeight + 4 > 285) {
            doc.addPage();
            y = 16;
          }

          doc.addImage(
            step.screenshotDataUrl,
            "PNG",
            margin,
            y + 2,
            targetWidth,
            targetHeight,
            undefined,
            "FAST"
          );
          y += targetHeight + 6;
        } catch {
          y += 4;
        }
      } else {
        y += 4;
      }
    }
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    addBrandedFooter(doc);
  }

  return doc.output("blob");
};
