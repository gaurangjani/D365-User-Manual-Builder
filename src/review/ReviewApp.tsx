import { useEffect, useState } from "react";
import type { RecordingSession, Step } from "../models/types";
import { applyScreenshotEditsToDataUrl } from "../services/redactionService";
import { runtimeSendMessage } from "../utils/browserUtils";
import { RedactionCanvas } from "./components/RedactionCanvas";

type SessionResponse = { ok: boolean; session?: RecordingSession | null; error?: string };

export const ReviewApp = (): JSX.Element => {
  const [session, setSession] = useState<RecordingSession | null>(null);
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
    <div className="container" style={{ maxWidth: 980 }}>
      <h2>Review - {session.title}</h2>
      <p className="muted">
        Edit instructions, redact screenshots, and export only after validation of every step.
      </p>
      <div className="row" style={{ marginBottom: 12 }}>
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
      {error ? <div className="card danger">{error}</div> : null}
      {session.steps.map((step) => (
        <div className="card" key={step.id}>
          <h3>
            Step {step.stepNumber} - {step.title}
          </h3>
          <div className="row">
            <div style={{ flex: 1, minWidth: 320 }}>
              <label>Title</label>
              <input
                value={step.title}
                onChange={(e) => updateStep(step.id, { title: e.target.value })}
              />
              <label style={{ marginTop: 8, display: "block" }}>Instruction</label>
              <textarea
                value={step.instruction}
                onChange={(e) => updateStep(step.id, { instruction: e.target.value })}
                rows={4}
              />
              <label style={{ marginTop: 8, display: "block" }}>Notes</label>
              <textarea
                value={step.notes}
                onChange={(e) => updateStep(step.id, { notes: e.target.value })}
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
      ))}
      <p className="muted">d365finance.uk</p>
    </div>
  );
};
