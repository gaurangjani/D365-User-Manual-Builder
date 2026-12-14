import { useEffect, useState } from "react";
import type { RecordingSession } from "../models/types";
import { runtimeSendMessage } from "../utils/browserUtils";

const SESSIONS_KEY = "recordingSessions";

export const SidePanelApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
  const [session, setSession] = useState<RecordingSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = (): void => {
      runtimeSendMessage<{ ok: boolean; session: RecordingSession | null }>({
        type: "GET_CURRENT_SESSION"
      })
        .then((response) => {
          if (!cancelled) {
            setSession(response.session);
          }
        })
        .catch(() => undefined);
    };
    load();
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string): void => {
      if (area === "local" && changes[SESSIONS_KEY]) {
        load();
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, []);

  const steps = session ? [...session.steps].sort((a, b) => a.stepNumber - b.stepNumber) : [];

  return (
    <div className="container">
      <h2>D365 Manual Builder</h2>
      {session ? (
        <>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>{session.title}</h3>
            <p className="muted">
              {session.status} | {steps.length} captured step(s). This list updates live while you record.
            </p>
            <button onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL("review.html") })}>
              Open Review
            </button>
          </div>
          {steps.length === 0 ? (
            <div className="card">No steps captured yet. Start recording and click through your process.</div>
          ) : (
            steps.map((step) => (
              <div className="card" key={step.id}>
                <strong>
                  {step.stepNumber}. {step.title}
                </strong>
                <p className="muted" style={{ margin: "4px 0" }}>
                  {step.pageTitle || "Page not detected"} | {new Date(step.timestamp).toLocaleTimeString()}
                </p>
                {step.screenshotDataUrl ? (
                  <img
                    src={step.screenshotDataUrl}
                    alt={`Screenshot for step ${step.stepNumber}`}
                    style={{ width: "100%", borderRadius: 4, border: "1px solid #ddd" }}
                  />
                ) : null}
                {step.warnings.length > 0 ? <p className="muted">{step.warnings.join(" ")}</p> : null}
              </div>
            ))
          )}
        </>
      ) : (
        <div className="card">No active session. Create one from the popup.</div>
      )}
      <p className="page-footer">
        Crafted by{" "}
        <a href="https://d365finance.uk" target="_blank" rel="noreferrer">
          d365finance.uk
        </a>{" "}
        · {currentYear}
      </p>
    </div>
  );
};
