import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun
} from "docx";
import type { RecordingSession, Step } from "../models/types";
import type { ExportOptions } from "../models/exportOptions";

const base64ToUint8Array = (dataUrl: string): Uint8Array => {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const defaultOptions: ExportOptions = {
  includeScreenshots: true,
  includeNotes: true,
  includeElement: true,
  includeRole: true,
  includeUrl: true
};

const createStepParagraphs = (step: Step, options: ExportOptions): Paragraph[] => {
  const paragraphs: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun(`Step ${step.stepNumber}: ${step.title}`)]
    }),
    new Paragraph(step.instruction),
    new Paragraph(`Action: ${step.detectedActionType}`)
  ];

  if (options.includeElement) {
    paragraphs.push(new Paragraph(`Element: ${step.detectedElementLabel || "-"}`));
  }
  if (options.includeRole) {
    paragraphs.push(new Paragraph(`Role: ${step.detectedElementRole || "-"}`));
  }
  if (options.includeUrl) {
    paragraphs.push(new Paragraph(`URL: ${step.sanitisedUrl || "-"}`));
  }

  if (options.includeScreenshots && step.screenshotDataUrl?.startsWith("data:image")) {
    paragraphs.push(
      new Paragraph({
        children: [
          new ImageRun({
            data: base64ToUint8Array(step.screenshotDataUrl),
            transformation: { width: 520, height: 300 }
          })
        ]
      })
    );
  }

  if (options.includeNotes && step.notes.trim()) {
    paragraphs.push(new Paragraph(`Notes: ${step.notes}`));
  }

  return paragraphs;
};

export const exportSessionToDocxBlob = async (
  session: RecordingSession,
  options: ExportOptions = defaultOptions
): Promise<Blob> => {
  const content: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(session.title)] }),
    new Paragraph(`Process: ${session.processName || "-"}`),
    new Paragraph(`System: ${session.systemType}`),
    new Paragraph(`Environment: ${session.environmentName || "-"}`),
    new Paragraph("Crafted with D365 Manual Builder by d365finance.uk"),
    new Paragraph("")
  ];

  if (session.manualDraft?.sections?.length) {
    for (const section of session.manualDraft.sections) {
      content.push(
        new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(section.title)] }),
        new Paragraph(`Purpose: ${section.purpose}`),
        new Paragraph(`Why: ${section.why}`),
        new Paragraph(`Summary: ${section.summary}`),
        new Paragraph(`Prerequisites: ${section.prerequisites.join("; ") || "-"}`),
        new Paragraph(`Validation: ${section.validation}`)
      );

      if (options.includeNotes && section.notes.length > 0) {
        content.push(new Paragraph(`Section notes: ${section.notes.join("; ")}`));
      }
      if (section.troubleshooting.length > 0) {
        content.push(new Paragraph(`Troubleshooting: ${section.troubleshooting.join("; ")}`));
      }

      for (const step of section.steps) {
        content.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            children: [new TextRun(`Step ${step.stepNumber}: ${step.title}`)]
          }),
          new Paragraph(`Purpose: ${step.purpose}`),
          new Paragraph(`Instruction: ${step.instruction}`),
          new Paragraph(`Expected outcome: ${step.expectedOutcome}`),
          new Paragraph(`Why it matters: ${step.whyItMatters}`)
        );
        if (options.includeNotes) {
          content.push(new Paragraph(`Notes: ${step.notes}`));
        }
        if (step.warnings.length > 0) {
          content.push(new Paragraph(`Warnings: ${step.warnings.join("; ")}`));
        }
        content.push(new Paragraph(""));
      }
    }
  } else {
    for (const step of session.steps) {
      content.push(...createStepParagraphs(step, options), new Paragraph(""));
    }
  }

  const doc = new Document({
    sections: [
      {
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun("Crafted with D365 Manual Builder by "),
                  new ExternalHyperlink({
                    children: [new TextRun({ text: "d365finance.uk", style: "Hyperlink" })],
                    link: "https://d365finance.uk"
                  })
                ]
              })
            ]
          })
        },
        children: content
      }
    ]
  });

  return Packer.toBlob(doc);
};
