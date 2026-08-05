import { useEffect, useState } from "react";
import type { RecordingSession, Step } from "../models/types";
import { applyScreenshotEditsToDataUrl } from "../services/redactionService";
import { runtimeSendMessage } from "../utils/browserUtils";
import { RedactionCanvas } from "./components/RedactionCanvas";

type SessionResponse = { ok: boolean; session?: RecordingSession | null; error?: string };
type StepDraft = Pick<Step, "title" | "instruction" | "notes">;

export const ReviewApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
  const [session, setSession] = useState<RecordingSession | null>(null);
  const [drafts, setDrafts] = useState<Record<string, StepDraft>>({});
  const [error, setError] = useState("");

  const refresh = async (): Promise<void> => {
    const response = await runtimeSendMessage<{ ok: boolean; session: RecordingSession | null }>({
      type: "GET_CURRENT_SESSION"
    });
    setSession(response.session);
  };

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!session) {
      setDrafts({});
      return;
    }
    setDrafts((previous) => {
      const next = { ...previous };
      for (const step of session.steps) {
        next[step.id] = {
          title: step.title,
          instruction: step.instruction,
          notes: step.notes
        };
      }
      return next;
    });
  }, [session]);

  const setDraftField = (stepId: string, field: keyof StepDraft, value: string): void => {
    setDrafts((previous) => {
      const existing = previous[stepId] ?? { title: "", instruction: "", notes: "" };
      return {
        ...previous,
        [stepId]: {
          ...existing,
          [field]: value
        }
      };
    });
  };

  const getDraft = (step: Step): StepDraft =>
    drafts[step.id] ?? {
      title: step.title,
      instruction: step.instruction,
      notes: step.notes
    };

  const updateStep = async (stepId: string, patch: Partial<Step>): Promise<void> => {
    if (!session) {
      return;
    }
    const payload: {
      sessionId: string;
      stepId: string;
      title?: string;
      instruction?: string;
      notes?: string;
      screenshotDataUrl?: string;
      originalScreenshotDataUrl?: string;
      redactionRegions?: Step["redactionRegions"];
      annotations?: Step["annotations"];
    } = {
      sessionId: session.id,
      stepId
    };
    if (patch.title !== undefined) {
      payload.title = patch.title;
    }
    if (patch.instruction !== undefined) {
      payload.instruction = patch.instruction;
    }
    if (patch.notes !== undefined) {
      payload.notes = patch.notes;
    }
    if (patch.redactionRegions !== undefined) {
      payload.redactionRegions = patch.redactionRegions;
    }
    if (patch.annotations !== undefined) {
      payload.annotations = patch.annotations;
    }
    if (patch.screenshotDataUrl !== undefined) {
      payload.screenshotDataUrl = patch.screenshotDataUrl;
    }
    if (patch.originalScreenshotDataUrl !== undefined) {
      payload.originalScreenshotDataUrl = patch.originalScreenshotDataUrl;
    }

    const response = await runtimeSendMessage<SessionResponse>({
      type: "UPDATE_STEP",
      payload
    });
    if (!response.ok) {
      setError(response.error ?? "Failed to update step.");
      return;
    }
    setSession(response.session ?? null);
  };

  const saveScreenshotEdits = async (
    step: Step,
    regions: Step["redactionRegions"],
    annotations: Step["annotations"]
  ): Promise<void> => {
    if (!step.screenshotDataUrl) {
      return;
    }
    const sourceDataUrl = step.originalScreenshotDataUrl ?? step.screenshotDataUrl;
    const editedDataUrl = await applyScreenshotEditsToDataUrl(sourceDataUrl, regions, annotations);
    await updateStep(step.id, {
      redactionRegions: regions,
      annotations,
      screenshotDataUrl: editedDataUrl,
      originalScreenshotDataUrl: sourceDataUrl
    });
  };

  const deleteStep = async (stepId: string): Promise<void> => {
    if (!session) {
      return;
    }
    if (!window.confirm("Remove this step from the manual?")) {
      return;
    }
    const response = await runtimeSendMessage<SessionResponse>({
      type: "DELETE_STEP",
      payload: {
        sessionId: session.id,
        stepId
      }
    });
    if (!response.ok) {
      setError(response.error ?? "Failed to delete step.");
      return;
    }
    setSession(response.session ?? null);
  };

  const exportFormat = async (
    type: "EXPORT_MARKDOWN" | "EXPORT_HTML" | "EXPORT_DOCX" | "EXPORT_PDF"
  ): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await runtimeSendMessage<SessionResponse>({
      type,
      payload: { sessionId: session.id }
    });
    if (!response.ok) {
      setError(response.error ?? "Export failed.");
      return;
    }
    setSession(response.session ?? null);
  };

  if (!session) {
    return (
      <div className="container">
        <h2>Review Steps</h2>
        <div className="card">{error || "No active session. Start recording from the popup."}</div>
      </div>
    );
  }

  return (
    <div className="container review-page" style={{ maxWidth: 980 }}>
      <div className="card">
        <h2>Review - {session.title}</h2>
        <p className="muted">
          Edit instructions, redact screenshots, and export only after validation of every step.
        </p>
        <div className="row" style={{ marginTop: 8 }}>
          <span className="pill">{session.steps.length} Step(s)</span>
          <span className="pill">{session.systemType}</span>
          <span className="pill">{session.environmentName || "No environment"}</span>
          <span className="pill">Updated {new Date(session.updatedAt).toLocaleDateString()}</span>
        </div>
      </div>
      <div className="card">
        <div className="row">
          <button onClick={() => exportFormat("EXPORT_MARKDOWN")} disabled={session.steps.length === 0}>
            Export Markdown
          </button>
          <button onClick={() => exportFormat("EXPORT_HTML")} disabled={session.steps.length === 0}>
            Export HTML
          </button>
          <button onClick={() => exportFormat("EXPORT_DOCX")} disabled={session.steps.length === 0}>
            Export Word
          </button>
          <button onClick={() => exportFormat("EXPORT_PDF")} disabled={session.steps.length === 0}>
            Export PDF
          </button>
        </div>
      </div>
      {error ? <div className="card danger">{error}</div> : null}
      {session.steps.map((step) => {
        const draft = getDraft(step);
        return (
          <div className="card" key={step.id}>
            <h3>
              Step {step.stepNumber} - {step.title}
            </h3>
            <div className="row">
              <div style={{ flex: 1, minWidth: 320 }}>
                <label>Title</label>
                <input
                  value={draft.title}
                  onChange={(e) => setDraftField(step.id, "title", e.target.value)}
                  onBlur={() => updateStep(step.id, { title: draft.title })}
                />
                <label style={{ marginTop: 8, display: "block" }}>Instruction</label>
                <textarea
                  value={draft.instruction}
                  onChange={(e) => setDraftField(step.id, "instruction", e.target.value)}
                  onBlur={() => updateStep(step.id, { instruction: draft.instruction })}
                  rows={4}
                />
                <label style={{ marginTop: 8, display: "block" }}>Notes</label>
                <textarea
                  value={draft.notes}
                  onChange={(e) => setDraftField(step.id, "notes", e.target.value)}
                  onBlur={() => updateStep(step.id, { notes: draft.notes })}
                  rows={3}
                />
                {step.warnings.length > 0 ? (
                  <div className="card danger">
                    {step.warnings.map((warning) => (
                      <div key={warning}>{warning}</div>
                    ))}
                  </div>
                ) : null}
                <div style={{ marginTop: 8 }}>
                  <button className="danger" onClick={() => deleteStep(step.id)}>
                    Remove Step
                  </button>
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 320 }}>
                {step.screenshotDataUrl ? (
                  <RedactionCanvas
                    dataUrl={step.originalScreenshotDataUrl ?? step.screenshotDataUrl}
                    regions={step.redactionRegions}
                    annotations={step.annotations ?? []}
                    onChange={(regions, annotations) => {
                      saveScreenshotEdits(step, regions, annotations).catch((err: Error) =>
                        setError(err.message)
                      );
                    }}
                  />
                ) : (
                  <div className="muted">No screenshot for this step.</div>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <p className="page-footer page-footer-fixed">
        Crafted with D365 Manual Builder by{" "}
        <a href="https://d365finance.uk" target="_blank" rel="noreferrer">
          d365finance.uk
        </a>{" "}
        · {currentYear}
      </p>
    </div>
  );
};
