import { v4 as uuid } from "uuid";
import type { RecordingSession, SessionStatus, Step, SystemType } from "../models/types";
import { nowIso } from "../utils/dateUtils";

interface CreateSessionInput {
  title: string;
  processName: string;
  systemType: SystemType;
  environmentName: string;
}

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
    patch: Partial<Pick<Step, "title" | "instruction" | "notes" | "redactionRegions" | "screenshotDataUrl">>
  ): RecordingSession {
    return {
      ...session,
      steps: session.steps.map((step) =>
        step.id === stepId ? { ...step, ...patch, userEdited: true } : step
      ),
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
