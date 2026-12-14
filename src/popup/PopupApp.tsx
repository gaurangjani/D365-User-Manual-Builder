import { useEffect, useState } from "react";
import type { RecordingSession, SystemType } from "../models/types";
import { runtimeSendMessage } from "../utils/browserUtils";
import { ProgressBanner } from "../utils/ProgressBanner";
import { useBusy } from "../utils/useBusy";
import { SessionControls } from "./components/SessionControls";
import { SessionForm } from "./components/SessionForm";

type SessionResponse = { ok: boolean; session?: RecordingSession; error?: string };

export const PopupApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
  const [session, setSession] = useState<RecordingSession | null>(null);
  const [error, setError] = useState("");
  const { busyLabel, isBusy, run } = useBusy();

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
    const response = await run("Creating the session", () =>
      runtimeSendMessage<SessionResponse>({
        type: "CREATE_SESSION",
        payload: input
      })
    );
    if (!response.ok || !response.session) {
      handleError(response.error ?? "Failed to create session.");
      return;
    }
    setSession(response.session);
    setError("");
  };

  const actionLabels: Record<string, string> = {
    START_RECORDING: "Starting recording",
    PAUSE_RECORDING: "Pausing recording",
    RESUME_RECORDING: "Resuming recording",
    STOP_RECORDING: "Stopping and building the manual draft",
    GENERATE_MANUAL_DRAFT: "Generating the manual draft"
  };

  const updateSession = async (type: string): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await run(actionLabels[type] ?? "Working", () =>
      runtimeSendMessage<SessionResponse>({
        type,
        payload: { sessionId: session.id }
      })
    );
    if (!response.ok || !response.session) {
      handleError(response.error ?? "Action failed.");
      return;
    }
    setSession(response.session);
  };

  const exportFormat = async (
    type: "EXPORT_MARKDOWN" | "EXPORT_HTML" | "EXPORT_DOCX" | "EXPORT_PDF"
  ): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await run("Exporting the manual", () =>
      runtimeSendMessage<{ ok: boolean; error?: string }>({
        type,
        payload: { sessionId: session.id }
      })
    );
    if (!response.ok) {
      handleError(response.error ?? "Export failed.");
    }
  };

  const deleteSession = async (): Promise<void> => {
    if (!session) {
      return;
    }
    const response = await run("Deleting the session", () =>
      runtimeSendMessage<{ ok: boolean; error?: string }>({
        type: "DELETE_SESSION",
        payload: { sessionId: session.id }
      })
    );
    if (!response.ok) {
      handleError(response.error ?? "Delete failed.");
      return;
    }
    setSession(null);
  };

  const openSidePanel = (): void => {
    chrome.windows
      .getCurrent()
      .then((win) => chrome.sidePanel.open({ windowId: win.id as number }))
      .then(() => window.close())
      .catch((err: Error) => handleError(err.message));
  };

  const openReview = (): void => {
    chrome.tabs.create({ url: chrome.runtime.getURL("review.html") });
  };

  return (
    <div className="container" style={{ width: 420 }}>
      <h2>D365 Manual Builder</h2>
      <p className="muted">Auto-capture runs while recording. Data is stored locally by default.</p>
      {error ? <div className="card danger">{error}</div> : null}
      <ProgressBanner label={busyLabel} />
      <fieldset className="busy-lock" disabled={isBusy}>
      {!session ? (
        <SessionForm onCreate={createSession} />
      ) : (
        <SessionControls
          session={session}
          onStart={() => updateSession("START_RECORDING")}
          onPause={() => updateSession("PAUSE_RECORDING")}
          onResume={() => updateSession("RESUME_RECORDING")}
          onStop={() => updateSession("STOP_RECORDING")}
          onGenerateManual={() => updateSession("GENERATE_MANUAL_DRAFT")}
          onOpenReview={openReview}
          onOpenSidePanel={openSidePanel}
          onExportMarkdown={() => exportFormat("EXPORT_MARKDOWN")}
          onExportHtml={() => exportFormat("EXPORT_HTML")}
          onExportDocx={() => exportFormat("EXPORT_DOCX")}
          onExportPdf={() => exportFormat("EXPORT_PDF")}
          onDelete={deleteSession}
        />
      )}
      </fieldset>
      <p className="page-footer" style={{ marginTop: 8 }}>
        Crafted by{" "}
        <a href="https://d365finance.uk" target="_blank" rel="noreferrer">
          d365finance.uk
        </a>{" "}
        · {currentYear}
      </p>
    </div>
  );
};
