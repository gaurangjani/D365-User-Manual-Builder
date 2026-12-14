import type { RecordingSession } from "../../models/types";

interface SessionControlsProps {
  session: RecordingSession;
  onStart: () => Promise<void>;
  onPause: () => Promise<void>;
  onResume: () => Promise<void>;
  onStop: () => Promise<void>;
  onGenerateManual: () => Promise<void>;
  onExportMarkdown: () => Promise<void>;
  onExportHtml: () => Promise<void>;
  onExportDocx: () => Promise<void>;
  onExportPdf: () => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenReview: () => void;
  onOpenSidePanel: () => void;
}

export const SessionControls = ({
  session,
  onStart,
  onPause,
  onResume,
  onStop,
  onGenerateManual,
  onExportMarkdown,
  onExportHtml,
  onExportDocx,
  onExportPdf,
  onDelete,
  onOpenReview,
  onOpenSidePanel
}: SessionControlsProps): JSX.Element => {
  const isRecording = session.status === "recording";
  const isPaused = session.status === "paused";

  return (
    <div className="card">
      <h3>{session.title}</h3>
      <p className="muted">
        {session.systemType} | {session.environmentName || "No environment"} | {session.status}
      </p>
      <p className="muted">{session.steps.length} captured step(s)</p>
      <p className="muted">AI-generated manual sections are built from captured steps.</p>
      <div className="row">
        <button onClick={onStart} disabled={isRecording}>
          Start Recording
        </button>
        <button onClick={onPause} disabled={!isRecording}>
          Pause
        </button>
        <button onClick={onResume} disabled={!isPaused}>
          Resume
        </button>
        <button onClick={onStop} disabled={!isRecording && !isPaused}>
          Stop
        </button>
        <button onClick={onGenerateManual} disabled={session.steps.length === 0}>
          Generate Manual Draft
        </button>
        <button onClick={onOpenSidePanel}>Show Steps in Sidebar</button>
        <button onClick={onOpenReview} disabled={session.steps.length === 0}>
          Review Manual
        </button>
        <button onClick={onExportMarkdown} disabled={session.steps.length === 0}>
          Export Markdown
        </button>
        <button onClick={onExportHtml} disabled={session.steps.length === 0}>
          Export HTML
        </button>
        <button onClick={onExportDocx} disabled={session.steps.length === 0}>
          Export Word
        </button>
        <button onClick={onExportPdf} disabled={session.steps.length === 0}>
          Export PDF
        </button>
        <button onClick={onDelete} className="danger">
          Delete Recording
        </button>
      </div>
    </div>
  );
};
