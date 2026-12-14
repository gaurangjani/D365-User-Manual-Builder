import { useEffect, useState } from "react";
import { ProgressBanner } from "../utils/ProgressBanner";
import { useBusy } from "../utils/useBusy";
import type { AiAuthMode, AiProvider, ExtensionSettings, ManualVerbosityMode } from "../models/types";
import { storageService } from "../services/storageService";
import { manualGeneratorService } from "../services/manualGeneratorService";
import { microsoftDocsService } from "../services/microsoftDocsService";
import { runtimeSendMessage } from "../utils/browserUtils";

type GenericResponse = { ok: boolean; error?: string; expiresAt?: string; message?: string };

const providerLabels: Record<AiProvider, string> = {
  openai: "OpenAI (ChatGPT API)",
  anthropic: "Anthropic Claude",
  openrouter: "OpenRouter",
  google_gemini: "Google Gemini",
  opencode: "Opencode",
  microsoft_copilot: "Microsoft Copilot-compatible endpoint"
};

const supportsProviderLogin = (provider: AiProvider): boolean =>
  provider === "google_gemini" || provider === "microsoft_copilot";

export const OptionsApp = (): JSX.Element => {
  const currentYear = new Date().getFullYear();
  const { busyLabel, isBusy, run } = useBusy();
  const [settings, setSettings] = useState<ExtensionSettings>({
    assistedCapture: true,
    showRecordingBadge: true,
    autoSuggestInstruction: true,
    includeElementInExport: true,
    includeRoleInExport: true,
    includeUrlInExport: true,
    manualVerbosityMode: "end_user",
    enableAiManualRewrite: false,
    pruneUnnecessarySteps: true,
    aiProvider: "openai",
    aiAuthMode: "api_key",
    aiApiKey: "",
    aiAccessToken: "",
    aiAccessTokenExpiresAt: "",
    aiModel: "gpt-4o-mini",
    aiEndpoint: "https://api.openai.com/v1/chat/completions",
    googleClientId: "",
    googleScopes: "https://www.googleapis.com/auth/generative-language",
    microsoftClientId: "",
    microsoftTenantId: "common",
    microsoftScopes: "https://graph.microsoft.com/User.Read openid profile offline_access",
    microsoftDocsMode: "off",
    microsoftDocsSources: "https://learn.microsoft.com/dynamics365/"
  });
  const [savedMessage, setSavedMessage] = useState("");
  const [docsMessage, setDocsMessage] = useState("");
  const [error, setError] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");

  const chooseDocsMode = async (mode: ExtensionSettings["microsoftDocsMode"]): Promise<void> => {
    setDocsMessage("");
    if (mode === "fetch") {
      // Must run directly from the click so Chrome can show its permission prompt.
      const granted = await microsoftDocsService.requestAccess();
      if (!granted) {
        setDocsMessage("Permission for learn.microsoft.com was not granted, so the setting was not changed.");
        return;
      }
    }
    setSettings((current) => ({ ...current, microsoftDocsMode: mode }));
  };

  useEffect(() => {
    storageService.getSettings().then(setSettings).catch(() => undefined);
  }, []);

  const save = async (): Promise<void> => {
    await storageService.saveSettings(settings);
    setSavedMessage("Saved.");
    setTimeout(() => setSavedMessage(""), 1200);
  };

  const setProvider = (provider: AiProvider): void => {
    const nextEndpoint = manualGeneratorService.getDefaultEndpoint(provider);
    const nextModel = manualGeneratorService.getDefaultModel(provider);
    setSettings((previous) => ({
      ...previous,
      aiProvider: provider,
      aiEndpoint: nextEndpoint,
      aiModel: nextModel,
      aiAuthMode:
        previous.aiAuthMode === "provider_login" && !supportsProviderLogin(provider)
          ? "api_key"
          : previous.aiAuthMode
    }));
  };

  const setAuthMode = (mode: AiAuthMode): void => {
    setSettings((previous) => ({
      ...previous,
      aiAuthMode: mode
    }));
  };

  const loginProvider = async (): Promise<void> => {
    setError("");
    await storageService.saveSettings(settings);
    const response = await run("Signing in to the AI provider", () =>
      runtimeSendMessage<GenericResponse>({ type: "AI_PROVIDER_LOGIN" })
    );
    if (!response.ok) {
      setError(response.error ?? "Provider login failed.");
      return;
    }
    const updated = await storageService.getSettings();
    setSettings(updated);
    setSavedMessage(response.expiresAt ? `Connected (expires ${new Date(response.expiresAt).toLocaleString()}).` : "Connected.");
  };

  const logoutProvider = async (): Promise<void> => {
    setError("");
    const response = await run("Signing out", () =>
      runtimeSendMessage<GenericResponse>({ type: "AI_PROVIDER_LOGOUT" })
    );
    if (!response.ok) {
      setError(response.error ?? "Provider logout failed.");
      return;
    }
    const updated = await storageService.getSettings();
    setSettings(updated);
    setSavedMessage("Disconnected.");
  };

  const testProviderConnection = async (): Promise<void> => {
    setError("");
    setConnectionMessage("");
    await storageService.saveSettings(settings);
    const response = await run("Testing the provider connection", () =>
      runtimeSendMessage<GenericResponse>({ type: "AI_TEST_PROVIDER_CONNECTION" })
    );
    if (!response.ok) {
      setError(response.error ?? "Connection test failed.");
      return;
    }
    setConnectionMessage(response.message ?? "Provider connection validated.");
  };

  return (
    <div className="container" style={{ maxWidth: 860 }}>
      <div className="card">
        <h2>D365 Manual Builder - Options</h2>
        <p className="muted">No telemetry upload. No credential capture. Local-first storage.</p>
      </div>
      <div className="progress-sticky">
        <ProgressBanner label={busyLabel} />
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
            checked={settings.pruneUnnecessarySteps}
            onChange={(e) => setSettings({ ...settings, pruneUnnecessarySteps: e.target.checked })}
          />
          <span>Remove unnecessary steps (duplicate or empty clicks; AI also removes noise when rewrite is enabled)</span>
        </label>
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
        <label style={{ marginTop: 10, display: "block" }}>Provider</label>
        <select value={settings.aiProvider} onChange={(e) => setProvider(e.target.value as AiProvider)}>
          {(Object.keys(providerLabels) as AiProvider[]).map((provider) => (
            <option value={provider} key={provider}>
              {providerLabels[provider]}
            </option>
          ))}
        </select>
        <label style={{ marginTop: 10, display: "block" }}>Authentication</label>
        <select
          value={settings.aiAuthMode}
          onChange={(e) => setAuthMode(e.target.value as AiAuthMode)}
        >
          <option value="api_key">API key</option>
          <option value="provider_login" disabled={!supportsProviderLogin(settings.aiProvider)}>
            Provider login {supportsProviderLogin(settings.aiProvider) ? "" : "(Google/Microsoft only)"}
          </option>
        </select>
        <label style={{ marginTop: 10, display: "block" }}>Model</label>
        <input
          value={settings.aiModel}
          onChange={(e) => setSettings({ ...settings, aiModel: e.target.value })}
          placeholder="Model name"
        />
        <label style={{ marginTop: 10, display: "block" }}>Endpoint</label>
        <input
          value={settings.aiEndpoint}
          onChange={(e) => setSettings({ ...settings, aiEndpoint: e.target.value })}
          placeholder="Provider endpoint"
        />
        <label style={{ marginTop: 14, display: "block", fontWeight: 600 }}>Microsoft Learn</label>
        <p style={{ margin: "4px 0 8px", fontSize: 12 }}>
          Only used when AI rewrite is on. Choose how the AI may use Microsoft documentation.
        </p>
        {(
          [
            ["off", "Off", "No documentation guidance. The AI writes from your recorded steps only."],
            [
              "restrict",
              "Restrict wording (nothing is fetched)",
              "Tells the AI to use only your recorded steps and not to invent guidance. It does not read any web pages."
            ],
            [
              "fetch",
              "Look up Microsoft Learn",
              "Searches learn.microsoft.com for your process and passes short excerpts to the AI to improve accuracy. Needs your permission for learn.microsoft.com. The process name and step names are sent to Microsoft's search."
            ]
          ] as const
        ).map(([value, title, help]) => (
          <label className="checkbox-row" key={value} style={{ alignItems: "flex-start", marginTop: 6 }}>
            <input
              type="radio"
              name="microsoftDocsMode"
              checked={settings.microsoftDocsMode === value}
              onChange={() => void chooseDocsMode(value)}
            />
            <span>
              <strong>{title}</strong>
              <br />
              <span style={{ fontSize: 12 }}>{help}</span>
            </span>
          </label>
        ))}
        {docsMessage ? <p style={{ fontSize: 12 }}>{docsMessage}</p> : null}
        <label style={{ marginTop: 10, display: "block" }}>Preferred Microsoft Learn URLs</label>
        <textarea
          rows={3}
          value={settings.microsoftDocsSources}
          onChange={(e) => setSettings({ ...settings, microsoftDocsSources: e.target.value })}
          placeholder="One or more learn.microsoft.com URLs, separated by commas or new lines"
        />

        {settings.aiAuthMode === "api_key" ? (
          <>
            <label style={{ marginTop: 10, display: "block" }}>API key</label>
            <input
              type="password"
              value={settings.aiApiKey}
              onChange={(e) => setSettings({ ...settings, aiApiKey: e.target.value })}
              placeholder="Provider API key"
            />
          </>
        ) : (
          <>
            {settings.aiProvider === "google_gemini" ? (
              <>
                <label style={{ marginTop: 10, display: "block" }}>Google OAuth Client ID</label>
                <input
                  value={settings.googleClientId}
                  onChange={(e) => setSettings({ ...settings, googleClientId: e.target.value })}
                  placeholder="Google OAuth client ID"
                />
                <label style={{ marginTop: 10, display: "block" }}>Google scopes</label>
                <input
                  value={settings.googleScopes}
                  onChange={(e) => setSettings({ ...settings, googleScopes: e.target.value })}
                  placeholder="Space-separated scopes"
                />
              </>
            ) : null}
            {settings.aiProvider === "microsoft_copilot" ? (
              <>
                <label style={{ marginTop: 10, display: "block" }}>Microsoft Client ID</label>
                <input
                  value={settings.microsoftClientId}
                  onChange={(e) => setSettings({ ...settings, microsoftClientId: e.target.value })}
                  placeholder="Microsoft app registration client ID"
                />
                <label style={{ marginTop: 10, display: "block" }}>Tenant ID (or common)</label>
                <input
                  value={settings.microsoftTenantId}
                  onChange={(e) => setSettings({ ...settings, microsoftTenantId: e.target.value })}
                  placeholder="common"
                />
                <label style={{ marginTop: 10, display: "block" }}>Microsoft scopes</label>
                <input
                  value={settings.microsoftScopes}
                  onChange={(e) => setSettings({ ...settings, microsoftScopes: e.target.value })}
                  placeholder="Space-separated scopes"
                />
              </>
            ) : null}
            <div className="row" style={{ marginTop: 10 }}>
              <button onClick={loginProvider} disabled={!supportsProviderLogin(settings.aiProvider) || isBusy}>
                Sign in with provider
              </button>
              <button onClick={logoutProvider} disabled={isBusy}>Sign out</button>
            </div>
            <p className="muted" style={{ marginBottom: 0 }}>
              {settings.aiAccessToken
                ? `Connected. Token expiry: ${settings.aiAccessTokenExpiresAt || "unknown"}`
                : "Not connected."}
            </p>
          </>
        )}
        <div className="row" style={{ marginTop: 10 }}>
          <button onClick={testProviderConnection} disabled={isBusy}>Test Provider Connection</button>
        </div>
        {connectionMessage ? <p className="muted">{connectionMessage}</p> : null}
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
        {error ? <p className="danger">{error}</p> : null}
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
