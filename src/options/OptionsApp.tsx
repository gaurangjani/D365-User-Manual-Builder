import { useEffect, useState } from "react";
import type { ExtensionSettings, ManualVerbosityMode } from "../models/types";
import { storageService } from "../services/storageService";

export const OptionsApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState<ExtensionSettings>({
    assistedCapture: true,
    showRecordingBadge: true,
    autoSuggestInstruction: true,
    includeElementInExport: true,
    includeRoleInExport: true,
    includeUrlInExport: true,
    manualVerbosityMode: "end_user",
    enableAiManualRewrite: false,
    openAiApiKey: "",
    openAiModel: "gpt-4o-mini"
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
        <h3 style={{ marginTop: 0 }}>Manual generation mode</h3>
        <label>Verbosity mode</label>
        <select
          value={settings.manualVerbosityMode}
          onChange={(e) =>
            setSettings({
              ...settings,
              manualVerbosityMode: e.target.value as ManualVerbosityMode
            })
          }
        >
          <option value="end_user">End-user</option>
          <option value="trainer">Trainer</option>
          <option value="auditor">Auditor (trace-oriented)</option>
        </select>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>AI manual rewrite (optional)</h3>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={settings.enableAiManualRewrite}
            onChange={(e) =>
              setSettings({ ...settings, enableAiManualRewrite: e.target.checked })
            }
          />
          <span>Enable AI rewrite for business-style manual sections</span>
        </label>
        <label style={{ marginTop: 10, display: "block" }}>OpenAI model</label>
        <input
          value={settings.openAiModel}
          onChange={(e) => setSettings({ ...settings, openAiModel: e.target.value })}
          placeholder="gpt-4o-mini"
        />
        <label style={{ marginTop: 10, display: "block" }}>OpenAI API key</label>
        <input
          type="password"
          value={settings.openAiApiKey}
          onChange={(e) => setSettings({ ...settings, openAiApiKey: e.target.value })}
          placeholder="sk-..."
        />
        <p className="muted" style={{ marginBottom: 0 }}>
          API key stays in local extension storage and is used only when you trigger manual generation.
        </p>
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
