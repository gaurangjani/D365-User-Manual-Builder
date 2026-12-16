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
import { getStepDetails } from "./exportStepDetails";

const base64ToUint8Array = (dataUrl: string): Uint8Array => {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const MAX_IMAGE_WIDTH = 520;

// Reads the PNG header so screenshots keep their real aspect ratio instead of being squashed.
const imageRunOptions = (dataUrl: string): {
  type: "png" | "jpg";
  data: Uint8Array;
  transformation: { width: number; height: number };
} => {
  const data = base64ToUint8Array(dataUrl);
  const isPng = dataUrl.startsWith("data:image/png");
  let width = MAX_IMAGE_WIDTH;
  let height = 300;
  if (isPng && data.length > 24) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const w = view.getUint32(16);
    const h = view.getUint32(20);
    if (w > 0 && h > 0) {
      width = Math.min(MAX_IMAGE_WIDTH, w);
      height = Math.round((width * h) / w);
    }
  }
  return { type: isPng ? "png" : "jpg", data, transformation: { width, height } };
};

const defaultOptions: ExportOptions = {
  includeScreenshots: true,
  includeNotes: true,
  includeElement: true,
  includeRole: true,
  includeUrl: true
};

const createLabeledParagraph = (label: string, value: string): Paragraph =>
  new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text: `${label}: `, bold: true }), new TextRun(value || "-")]
  });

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

const createStepParagraphs = (step: Step, options: ExportOptions): Paragraph[] => {
  const paragraphs: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 240, after: 120 },
      children: [new TextRun(`Step ${step.stepNumber}: ${step.title}`)]
    }),
    createLabeledParagraph("Instruction", step.instruction),
    createLabeledParagraph("Action", step.detectedActionType)
  ];

  if (options.includeElement) {
    paragraphs.push(createLabeledParagraph("Element", step.detectedElementLabel || "-"));
  }
  if (options.includeRole) {
    paragraphs.push(createLabeledParagraph("Role", step.detectedElementRole || "-"));
  }
  if (options.includeUrl) {
    paragraphs.push(createLabeledParagraph("URL", step.sanitisedUrl || "-"));
  }

  if (options.includeScreenshots && step.screenshotDataUrl?.startsWith("data:image")) {
    paragraphs.push(
      new Paragraph({
        children: [
          new ImageRun(imageRunOptions(step.screenshotDataUrl))
        ]
      })
    );
  }

  if (options.includeNotes && step.notes.trim()) {
    paragraphs.push(createLabeledParagraph("Notes", step.notes));
  }

  return paragraphs;
};

export const exportSessionToDocxBlob = async (
  session: RecordingSession,
  options: ExportOptions = defaultOptions
): Promise<Blob> => {
  const content: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new TextRun({ text: session.title, bold: true })]
    }),
    createLabeledParagraph("Process", session.processName || "-"),
    createLabeledParagraph("System", session.systemType),
    createLabeledParagraph("Environment", session.environmentName || "-"),
    new Paragraph({
      spacing: { after: 240 },
      children: [new TextRun({ text: "Crafted with D365 Manual Builder by d365finance.uk", italics: true })]
    }),
    new Paragraph("")
  ];

  if (session.manualDraft?.sections?.length) {
    for (const section of session.manualDraft.sections) {
      content.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 280, after: 120 },
          children: [new TextRun({ text: section.title, bold: true })]
        }),
        createLabeledParagraph("Purpose", section.purpose),
        createLabeledParagraph("Why", section.why),
        createLabeledParagraph("Summary", section.summary),
        createLabeledParagraph("Prerequisites", section.prerequisites.join("; ") || "-"),
        createLabeledParagraph("Validation", section.validation)
      );

      if (options.includeNotes && section.notes.length > 0) {
      content.push(createLabeledParagraph("Section notes", section.notes.join("; ")));
      }
      if (section.troubleshooting.length > 0) {
      content.push(createLabeledParagraph("Troubleshooting", section.troubleshooting.join("; ")));
      }

      for (const step of section.steps) {
        const screenshotDataUrl = getManualStepScreenshot(session, step.sourceStepIds);
        content.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            spacing: { before: 200, after: 80 },
            children: [new TextRun(`Step ${step.stepNumber}: ${step.title}`)]
          }),
          createLabeledParagraph("Purpose", step.purpose),
          createLabeledParagraph("Instruction", step.instruction),
          createLabeledParagraph("Expected outcome", step.expectedOutcome),
          createLabeledParagraph("Why it matters", step.whyItMatters)
        );
        for (const detail of getStepDetails(session, step.sourceStepIds, options)) {
          content.push(createLabeledParagraph(detail.label, detail.value));
        }
        if (options.includeNotes) {
          content.push(createLabeledParagraph("Notes", step.notes));
        }
        if (step.warnings.length > 0) {
          content.push(createLabeledParagraph("Warnings", step.warnings.join("; ")));
        }
        if (options.includeScreenshots && screenshotDataUrl.startsWith("data:image")) {
          content.push(
            createLabeledParagraph("Screenshot", "Captured evidence"),
            new Paragraph({
              children: [
                new ImageRun(imageRunOptions(screenshotDataUrl))
              ]
            })
          );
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
