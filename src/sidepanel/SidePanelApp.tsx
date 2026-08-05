import { useEffect, useState } from "react";
import type { RecordingSession } from "../models/types";
import { runtimeSendMessage } from "../utils/browserUtils";

export const SidePanelApp = (): JSX.Element => {
  const [session, setSession] = useState<RecordingSession | null>(null);

  useEffect(() => {
    runtimeSendMessage<{ ok: boolean; session: RecordingSession | null }>({
      type: "GET_CURRENT_SESSION"
    })
      .then((response) => setSession(response.session))
      .catch(() => undefined);
  }, []);

  return (
    <div className="container">
      <h2>D365 Manual Builder</h2>
      <p className="muted">Use popup controls to record steps. Review and redact here.</p>
      {session ? (
        <div className="card">
          <h3>{session.title}</h3>
          <p className="muted">{session.status}</p>
          <button onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL("review.html") })}>
            Open Review
          </button>
        </div>
      ) : (
        <div className="card">No active session.</div>
      )}
      <p className="muted">d365finance.uk</p>
    </div>
  );
};
