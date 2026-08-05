import { useEffect, useState } from "react";
import type { ExtensionSettings } from "../models/types";
import { storageService } from "../services/storageService";

export const OptionsApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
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
      <div className="card">
        <h2>D365 Manual Builder - Options</h2>
        <p className="muted">No telemetry upload. No credential capture. Local-first storage.</p>
      </div>
      <div className="card">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={settings.assistedCapture}
            onChange={(e) => setSettings({ ...settings, assistedCapture: e.target.checked })}
          />
          <span>Assisted auto-capture while recording (capture steps on click/change/Enter/Tab)</span>
        </label>
      </div>
      <div className="card">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={settings.showRecordingBadge}
            onChange={(e) => setSettings({ ...settings, showRecordingBadge: e.target.checked })}
          />
          <span>Show recording badge on D365 pages</span>
        </label>
      </div>
      <div className="card">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={settings.autoSuggestInstruction}
            onChange={(e) =>
              setSettings({ ...settings, autoSuggestInstruction: e.target.checked })
            }
          />
          <span>Auto-suggest instruction text on capture</span>
        </label>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Export content options</h3>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={settings.includeElementInExport}
            onChange={(e) =>
              setSettings({ ...settings, includeElementInExport: e.target.checked })
            }
          />
          <span>Include Element in exported manuals</span>
        </label>
        <label className="checkbox-row" style={{ marginTop: 10 }}>
          <input
            type="checkbox"
            checked={settings.includeRoleInExport}
            onChange={(e) =>
              setSettings({ ...settings, includeRoleInExport: e.target.checked })
            }
          />
          <span>Include Role in exported manuals</span>
        </label>
        <label className="checkbox-row" style={{ marginTop: 10 }}>
          <input
            type="checkbox"
            checked={settings.includeUrlInExport}
            onChange={(e) => setSettings({ ...settings, includeUrlInExport: e.target.checked })}
          />
          <span>Include URL in exported manuals</span>
        </label>
      </div>
      <div className="card">
        <button onClick={save}>Save options</button>
        <span style={{ marginLeft: 8 }} className="muted">
          {savedMessage}
        </span>
        <p className="page-footer" style={{ marginBottom: 0 }}>
          Crafted with D365 Manual Builder by{" "}
          <a href="https://d365finance.uk" target="_blank" rel="noreferrer">
            d365finance.uk
          </a>{" "}
          · {currentYear}
        </p>
      </div>
    </div>
  );
};
