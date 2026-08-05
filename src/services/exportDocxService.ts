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

  for (const step of session.steps) {
    content.push(...createStepParagraphs(step, options), new Paragraph(""));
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
