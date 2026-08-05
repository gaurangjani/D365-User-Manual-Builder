import { useEffect, useState } from "react";
import type { ExtensionSettings } from "../models/types";
import { storageService } from "../services/storageService";

export const OptionsApp = (): JSX.Element => {
  const [settings, setSettings] = useState<ExtensionSettings>({
    assistedCapture: true,
    showRecordingBadge: true,
    autoSuggestInstruction: true,
    includeElementInExport: true,
    includeRoleInExport: true,
    includeUrlInExport: true
  });
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    storageService.getSettings().then(setSettings).catch(() => undefined);
  }, []);

  const save = async (): Promise<void> => {
    await storageService.saveSettings(settings);
    setSavedMessage("Saved.");
    setTimeout(() => setSavedMessage(""), 1000);
  };

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <h2>D365 Manual Builder - Options</h2>
      <p className="muted">No telemetry upload. No credential capture. Local-first storage.</p>
      <div className="card">
        <label>
          <input
            type="checkbox"
            checked={settings.assistedCapture}
            onChange={(e) => setSettings({ ...settings, assistedCapture: e.target.checked })}
          />
          Assisted auto-capture while recording (capture steps on click/change/Enter/Tab)
        </label>
      </div>
      <div className="card">
        <label>
          <input
            type="checkbox"
            checked={settings.showRecordingBadge}
            onChange={(e) => setSettings({ ...settings, showRecordingBadge: e.target.checked })}
          />
          Show recording badge on D365 pages
        </label>
      </div>
      <div className="card">
        <label>
          <input
            type="checkbox"
            checked={settings.autoSuggestInstruction}
            onChange={(e) =>
              setSettings({ ...settings, autoSuggestInstruction: e.target.checked })
            }
          />
          Auto-suggest instruction text on capture
        </label>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Export content options</h3>
        <label>
          <input
            type="checkbox"
            checked={settings.includeElementInExport}
            onChange={(e) =>
              setSettings({ ...settings, includeElementInExport: e.target.checked })
            }
          />
          Include Element in exported manuals
        </label>
        <br />
        <label>
          <input
            type="checkbox"
            checked={settings.includeRoleInExport}
            onChange={(e) =>
              setSettings({ ...settings, includeRoleInExport: e.target.checked })
            }
          />
          Include Role in exported manuals
        </label>
        <br />
        <label>
          <input
            type="checkbox"
            checked={settings.includeUrlInExport}
            onChange={(e) => setSettings({ ...settings, includeUrlInExport: e.target.checked })}
          />
          Include URL in exported manuals
        </label>
      </div>
      <button onClick={save}>Save options</button>
      <span style={{ marginLeft: 8 }} className="muted">
        {savedMessage}
      </span>
      <p className="muted" style={{ marginTop: 12 }}>
        d365finance.uk
      </p>
    </div>
  );
};
