import { useEffect, useState } from "react";
import type { RecordingSession, SystemType } from "../models/types";
import { runtimeSendMessage } from "../utils/browserUtils";
import { SessionControls } from "./components/SessionControls";
import { SessionForm } from "./components/SessionForm";

type SessionResponse = { ok: boolean; session?: RecordingSession; error?: string };

export const PopupApp = (): JSX.Element => {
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

  const handleError = (message: string): void => setError(message);

  const createSession = async (input: {
    title: string;
    processName: string;
    systemType: SystemType;
    environmentName: string;
  }): Promise<void> => {
    const response = await runtimeSendMessage<SessionResponse>({
      type: "CREATE_SESSION",
      payload: input
    });
    if (!response.ok || !response.session) {
      handleError(response.error ?? "Failed to create session.");
      return;
    }
    setSession(response.session);
    setError("");
  };

  const updateSession = async (type: string): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await runtimeSendMessage<SessionResponse>({
      type,
      payload: { sessionId: session.id }
    });
    if (!response.ok || !response.session) {
      handleError(response.error ?? "Action failed.");
      return;
    }
    setSession(response.session);
  };

  const captureStep = async (): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await runtimeSendMessage<SessionResponse>({
      type: "CAPTURE_STEP",
      payload: { sessionId: session.id }
    });
    if (!response.ok) {
      handleError(response.error ?? "Capture failed.");
      return;
    }
    await refresh();
  };

  const exportFormat = async (
    type: "EXPORT_MARKDOWN" | "EXPORT_HTML" | "EXPORT_DOCX" | "EXPORT_PDF"
  ): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await runtimeSendMessage<{ ok: boolean; error?: string }>({
      type,
      payload: { sessionId: session.id }
    });
    if (!response.ok) {
      handleError(response.error ?? "Export failed.");
    }
  };

  const deleteSession = async (): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await runtimeSendMessage<{ ok: boolean; error?: string }>({
      type: "DELETE_SESSION",
      payload: { sessionId: session.id }
    });
    if (!response.ok) {
      handleError(response.error ?? "Delete failed.");
      return;
    }
    setSession(null);
  };

  const openReview = (): void => {
    chrome.tabs.create({ url: chrome.runtime.getURL("review.html") });
  };

  return (
    <div className="container" style={{ width: 420 }}>
      <h2>D365 Manual Builder</h2>
      <p className="muted">User-controlled capture only. Data is stored locally by default.</p>
      {error ? <div className="card danger">{error}</div> : null}
      {!session ? (
        <SessionForm onCreate={createSession} />
      ) : (
        <SessionControls
          session={session}
          onStart={() => updateSession("START_RECORDING")}
          onPause={() => updateSession("PAUSE_RECORDING")}
          onResume={() => updateSession("RESUME_RECORDING")}
          onStop={() => updateSession("STOP_RECORDING")}
          onCaptureStep={captureStep}
          onOpenReview={openReview}
          onExportMarkdown={() => exportFormat("EXPORT_MARKDOWN")}
          onExportHtml={() => exportFormat("EXPORT_HTML")}
          onExportDocx={() => exportFormat("EXPORT_DOCX")}
          onExportPdf={() => exportFormat("EXPORT_PDF")}
          onDelete={deleteSession}
        />
      )}
    </div>
  );
};
