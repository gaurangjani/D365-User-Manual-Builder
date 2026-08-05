import { v4 as uuid } from "uuid";
import type { RecordingSession, SessionStatus, Step, SystemType } from "../models/types";
import { nowIso } from "../utils/dateUtils";

interface CreateSessionInput {
  title: string;
  processName: string;
  systemType: SystemType;
  environmentName: string;
}

type StepUpdatePatch = Partial<
  Pick<
    Step,
    | "title"
    | "instruction"
    | "notes"
    | "redactionRegions"
    | "annotations"
    | "screenshotDataUrl"
    | "originalScreenshotDataUrl"
  >
>;

const applyStepPatch = (step: Step, patch: StepUpdatePatch): Step => {
  const updated = { ...step, userEdited: true };
  if (patch.title !== undefined) {
    updated.title = patch.title;
  }
  if (patch.instruction !== undefined) {
    updated.instruction = patch.instruction;
  }
  if (patch.notes !== undefined) {
    updated.notes = patch.notes;
  }
  if (patch.redactionRegions !== undefined) {
    updated.redactionRegions = patch.redactionRegions;
  }
  if (patch.annotations !== undefined) {
    updated.annotations = patch.annotations;
  }
  if (patch.screenshotDataUrl !== undefined) {
    updated.screenshotDataUrl = patch.screenshotDataUrl;
  }
  if (patch.originalScreenshotDataUrl !== undefined) {
    updated.originalScreenshotDataUrl = patch.originalScreenshotDataUrl;
  }
  return updated;
};

export const recordingService = {
  createSession(input: CreateSessionInput): RecordingSession {
    const now = nowIso();
    return {
      id: uuid(),
      title: input.title.trim(),
      processName: input.processName.trim(),
      systemType: input.systemType,
      environmentName: input.environmentName.trim(),
      createdAt: now,
      updatedAt: now,
      status: "draft",
      steps: [],
      exportHistory: []
    };
  },
  setStatus(session: RecordingSession, status: SessionStatus): RecordingSession {
    return {
      ...session,
      status,
      updatedAt: nowIso()
    };
  },
  addStep(session: RecordingSession, step: Step): RecordingSession {
    return {
      ...session,
      steps: [...session.steps, step],
      updatedAt: nowIso()
    };
  },
  updateStep(
    session: RecordingSession,
    stepId: string,
    patch: StepUpdatePatch
  ): RecordingSession {
    return {
      ...session,
      steps: session.steps.map((step) => (step.id === stepId ? applyStepPatch(step, patch) : step)),
      updatedAt: nowIso()
    };
  },
  deleteStep(session: RecordingSession, stepId: string): RecordingSession {
    const filtered = session.steps.filter((step) => step.id !== stepId);
    const renumbered = filtered.map((step, index) => ({
      ...step,
      stepNumber: index + 1
    }));
    return {
      ...session,
      steps: renumbered,
      updatedAt: nowIso()
    };
  }
};
