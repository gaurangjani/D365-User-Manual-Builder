# D365 Manual Builder - User Manual

## 1. Purpose

D365 Manual Builder helps you record process activity in Dynamics 365 and convert it into structured, business-facing user manuals.

It supports:

- Auto-capture while recording.
- Manual draft generation with section-level **Purpose**, **Why**, **Validation**, and step-level **Expected outcome**.
- Optional AI rewrite for business-style language.
- Configurable AI providers: OpenAI, Anthropic, OpenRouter, Google Gemini, Opencode, and Microsoft Copilot-compatible endpoints.
- Review/edit of generated manual sections.
- Screenshot redaction and shape annotation.
- Export to Markdown, HTML, Word (DOCX), and PDF.

## 2. Getting started

### Prerequisites

- Google Chrome
- Extension built and loaded from the `dist` folder

### Open the extension

Use any of these entry points:

- Popup (primary)
- Side panel
- Review page
- Options page

## 3. Create and run a recording session

1. Open the popup.
2. Create a session by entering:
   - Title
   - Process name
   - System type
   - Environment name
3. Click **Start Recording**.
4. Perform your process in D365.
5. Use **Pause**, **Resume**, and **Stop** as needed.

During recording, steps are auto-captured from supported interactions.

## 4. Generate a manual draft

After recording, use one of these:

- Click **Generate Manual Draft** in the popup, or
- Open **Review** and click **Generate Manual Draft** there.

The generated draft is section-based and designed for end-user documentation rather than automation scripts.

### Unnecessary steps are removed automatically

Browsers record every click, including accidental or repeated ones. When **Remove unnecessary steps** is enabled in Options (default), generation:

- Drops repeated clicks on the same element (no AI needed).
- If AI rewrite is enabled, lets the AI also omit steps that add nothing to the process.
- Never removes a step you edited or that has notes or warnings.

In **Review**, expand "N unnecessary step(s) removed from this manual" to see what was removed and why. To keep every recorded step, turn the setting off in Options and generate again.

## 5. Review and refine the manual

Open **Review Manual** from popup/side panel.

You can edit:

- Section fields: **Title**, **Purpose**, **Why**, **Validation**
- Step fields: **Instruction**, **Why it matters**, **Notes**
- Individual section regeneration using **Regenerate Section**

Quality issues are surfaced when required fields are missing or wording looks script-like.

## 6. Screenshot editing in Review

Each step screenshot supports:

- **Redact** mode (mask sensitive areas)
- Shapes:
  - Rectangle
  - Ellipse
  - Arrow
- **Zoom in/out**
- **Undo / Redo**
- **Clear Redactions**
- **Clear Shapes**

## 7. Export manuals

Export is available from Review (and popup when session has steps):

- Markdown
- HTML
- Word (DOCX)
- PDF

Export branding includes the clickable `d365finance.uk` link.

## 8. Options and output controls

In **Options**, configure:

- Assisted auto-capture
- Recording badge visibility
- Auto-suggested instruction text
- Manual verbosity mode:
  - End-user
  - Trainer
  - Auditor
- Optional AI rewrite:
  - Enable/disable
  - Provider
  - Model + endpoint
  - Authentication mode (API key or provider login where supported)
  - Google/Microsoft provider-login settings
  - **Test Provider Connection** to verify the endpoint, key and model
- Remove unnecessary steps (on by default)
- Export metadata toggles:
  - Include Element
  - Include Role
  - Include URL

If a toggle is disabled, that metadata is not included in export output.

### Setting up an AI provider

1. Tick **Enable AI rewrite**, choose the **Provider**, and enter the **Model**, **Endpoint** and **API key**.
2. Click **Test Provider Connection**, then **Save options**.

**OpenCode Zen (free models):** endpoint `https://opencode.ai/zen/v1/chat/completions`. Free models can hit a usage limit (error 429 "Free usage limit reached").

**OpenCode Go (subscription):** endpoint `https://opencode.ai/inference/go/openai/v1/chat/completions`, your Go API key, and a Go model ID from `https://opencode.ai/inference/go/v1/models` (use the plain ID, not `opencode-go/<id>`).

### Microsoft Learn options

Under the AI settings, **Microsoft Learn** has three choices. They only matter when AI rewrite is on.

| Choice | What it does |
| --- | --- |
| **Off** (default) | The AI writes from your recorded steps only. |
| **Restrict wording** | Tells the AI to use only your recorded steps and not invent guidance. Nothing is fetched. |
| **Look up Microsoft Learn** | Searches learn.microsoft.com using your process name and a few step names, and gives short result excerpts to the AI to improve accuracy. Chrome asks for permission first. The pages used are listed in Review. |

Always check the manual against Microsoft's documentation. The excerpts are search snippets, not full pages.

## 9. Security and privacy

- Local-first storage (no default external upload).
- No credential/token/cookie capture.
- Redact sensitive data before sharing exports.
- Optional AI rewrite is disabled by default and only runs when explicitly enabled.

See:

- [`PRIVACY.md`](PRIVACY.md)
- [`SECURITY.md`](SECURITY.md)

## 10. Troubleshooting

### Notes not saving or quota errors

- Ensure you are on latest build.
- Reload the extension after updates.
- Keep very large sessions split into smaller recordings when practical.

### "Could not load javascript 'assets/content.js'" when loading the extension

You selected the repository folder. Run `npm run build` and load the generated `dist` folder instead. If `npm` is blocked by PowerShell's execution policy, use `npm.cmd`, Command Prompt, or build on another machine.

### Provider test errors

| Error | Meaning and fix |
| --- | --- |
| `blocked by CORS policy` | The provider host is missing from `host_permissions`, or an old build is loaded. Rebuild, reload from `dist`, and check `dist/manifest.json`. |
| `429 FreeUsageLimitError` | OpenCode free usage limit reached. Wait, subscribe to OpenCode Go, or use another provider. |
| `400 MissingSessionID` | The `x-opencode-session` header is missing. Use a build that includes it. |
| Model not found / 4xx about the model | The model ID is not available on that endpoint. Pick a model the provider lists. |
| "AI rewrite unavailable: AI removed too many steps" | The AI's pruning was rejected by safeguards and the template draft was used. Regenerate, or turn off Remove unnecessary steps. |

### UI not reflecting latest changes

- Rebuild: `npm run build`
- Reload extension in `chrome://extensions`
- Reopen popup/review tab

## 11. Best practices

- Record one business process per session.
- Keep section purpose and why text business-oriented.
- Use notes for context, constraints, and exceptions.
- Redact sensitive values before exporting.
- Review all sections before distribution.
