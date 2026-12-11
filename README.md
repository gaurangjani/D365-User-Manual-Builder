# D365 Manual Builder

Enterprise-safe Chrome Extension (Manifest V3) for recording Microsoft Dynamics 365 business process steps and exporting user manuals.

## What this version delivers

This scaffold implements the core product architecture and **Phases 1-4 baseline**:

1. MV3 extension with background service worker and D365 content script.
2. React popup, side panel, options page, and review page.
3. Local-first recording session lifecycle: create, start, pause, resume, stop, delete.
4. Assisted auto-capture during recording (user-controlled, no silent background recording).
5. D365-safe DOM detection (page title, form/header hints, element metadata).
6. Sensitive-field warning hints and screenshot redaction workflow.
7. Local storage using `chrome.storage.local`.
8. AI-assisted manual draft generation with section-level Purpose, Why, Expected Outcome, Notes, and Validation.
9. Configurable AI providers: OpenAI, Anthropic, OpenRouter, Google Gemini, Opencode, and Microsoft Copilot-compatible endpoints.
10. AI authentication modes: API key for all providers, plus provider login for Google Gemini and Microsoft Copilot modes.
11. Markdown, HTML, Word (DOCX), and PDF export with download.
12. Export-field toggles (Element, Role, URL) configurable in Options.
13. Microsoft Learn option (Options > AI): **Off**, **Restrict wording** (tells the AI to use only your recorded steps; nothing is fetched) or **Look up Microsoft Learn** (searches learn.microsoft.com and gives short excerpts to the AI; Chrome asks for permission first). Pages used are listed in Review.
14. Automatic removal of unnecessary recorded steps: a rule-based pass (repeated clicks on the same element) plus optional AI pruning, with a list of removed steps in Review.

## Security and privacy defaults

- No silent monitoring: capture is user-initiated.
- No credential collection: no passwords, cookies, tokens, localStorage/sessionStorage extraction.
- No external uploads by default.
- Optional AI rewrite is user-triggered and disabled by default.
- Local-first data storage.
- Visible in-page recording indicator while recording.
- Review-and-edit before export.

## Project structure

```
public/
  icons/
src/
  background/
  content/
  popup/
  sidepanel/
  options/
  review/
  services/
  models/
  utils/
  styles/
tests/
  unit/
manifest.json
```

## Prerequisites

- Node.js 20+
- npm 10+
- Google Chrome

## Install

```bash
npm install
```

## Build

```bash
npm run build
```

Output is generated in `dist\`.

> **Corporate PCs where PowerShell blocks scripts:** `npm` may fail with "running scripts is disabled on this system". Use `npm.cmd install` and `npm.cmd run build`, run the commands from Command Prompt instead, or build on another machine and copy the resulting `dist` folder.

## Load extension in Chrome

You must load the **built** `dist` folder, not the repository root. The root `manifest.json` references `assets/*.js` files that only exist after `npm run build`; loading the root fails with "Could not load javascript 'assets/content.js'". Users who install from the Chrome Web Store do not build anything.

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `dist` folder.

## Development

```bash
npm run dev
```

## Tests

```bash
npm test
```

## Lint

```bash
npm run lint
```

## Functional flow

1. Open a supported D365 page.
2. Open extension popup and create a recording session.
3. Start recording.
4. Execute business actions in D365.
5. Steps are auto-captured while recording.
6. Open **Review** to generate/edit the manual draft sections, remove unwanted steps, and redact screenshots.
7. Export directly from popup or review page as Markdown, HTML, Word, or PDF.

## AI providers

Enable **AI manual rewrite** in Options, choose a provider, then enter the model, endpoint (a default is filled in) and API key. Use **Test Provider Connection** to verify. Every provider's host must be listed in `host_permissions` in `manifest.json`; otherwise Chrome blocks the call with a CORS error.

| Provider | Default endpoint | Notes |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1/chat/completions` | |
| Anthropic | `https://api.anthropic.com/v1/messages` | |
| OpenRouter | `https://openrouter.ai/api/v1/chat/completions` | Test uses the `/models` endpoint. |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/interactions` | Supports provider login. |
| Opencode (Zen) | `https://opencode.ai/zen/v1/chat/completions` | Free models are rate limited (HTTP 429 `FreeUsageLimitError`). |
| Opencode (Go) | set manually: `https://opencode.ai/inference/go/openai/v1/chat/completions` | Requires an OpenCode Go subscription and a Go model ID. |
| Microsoft Copilot-compatible | none, enter your own | Supports provider login. |

### Provider verification status

| Provider | Status |
| --- | --- |
| OpenCode Zen | Verified end to end: endpoint reachable, key accepted. Free models can return HTTP 429 when the free limit is reached. |
| OpenCode Go | Endpoint reachable and key accepted. The `x-opencode-session` header fix is implemented but not yet confirmed with a successful completion. |
| OpenAI | Not verified. Standard endpoint and request format. |
| Anthropic | Not verified. Standard endpoint; sends `x-api-key` and `anthropic-version`. |
| OpenRouter | Not verified. Standard endpoint and `/models` connection test. |
| Google Gemini | Not verified. The default `/v1beta/interactions` endpoint is unconfirmed; if it fails, try `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`. |
| Microsoft Copilot-compatible | No default endpoint; enter your own. |

Default model names for some providers may be retired (for example `gemini-1.5-flash`, `claude-3-5-sonnet-latest`). If a test reports model-not-found, enter a current model ID. Please report failures so defaults can be corrected.

### Using OpenCode

- **Host permission:** `https://opencode.ai/*` is in `host_permissions`. If you see `blocked by CORS policy ... opencode.ai`, you are running a build without it: rebuild, reload the extension from `dist`, and check `dist/manifest.json`.
- **Session header:** OpenCode requires an `x-opencode-session` header; the extension sends a random per-session ID automatically. Without it the API returns `400 MissingSessionID`.
- **Go plan:** Set the endpoint above, use the key from the OpenCode Go page, and use a Go model ID (list: `https://opencode.ai/inference/go/v1/models`). Use the plain model ID, not the `opencode-go/<id>` form used in OpenCode's own config.
- **Free tier:** Zen free models such as `big-pickle` return 429 when the free limit is reached. Wait, switch to Go, or use another provider.

## Removing unnecessary steps

When **Remove unnecessary steps** is on (default, in Options), manual generation filters recording noise:

1. **Rule-based pass (no AI):** drops repeated clicks on the same element on the same page.
2. **AI pass (only when AI rewrite is enabled):** the model may omit only clearly accidental clicks and focus/hover noise. It is told to keep navigation steps (workspace, menu, tab or page names such as Setup or Warehouse), steps that open a menu or dialog a later step needs, and anything needed for the walkthrough to stay followable from the home page.
3. **Safeguards:** steps you edited or that have notes or warnings are never removed. If the AI removes a protected step, every step, or more than half of the steps, its result is rejected and the template draft is used instead, with a note explaining why. Remaining steps are renumbered.
4. **Visibility:** Review shows a collapsible list of removed steps with the reason and whether a rule or the AI removed them. There is no per-step restore button; turn the setting off and regenerate to keep every step. **Regenerate Section** never removes steps.

## Export options

Use **Options** to control whether these fields are included in exported manuals:

- Element
- Role
- URL

These are enabled by default and can be turned off per user preference.

## Next planned increments

- Richer D365 control detection.
- Guided instruction templates and policy checks.
- Richer DOCX/PDF formatting templates and branding packs.
- Optional enterprise-controlled integrations (SharePoint, DevOps Wiki, etc.).

## Documentation

Project documentation is maintained in [`docs/`](docs):

- [User Manual](docs/D365%20Manual%20Builder%20%E2%80%94%20User%20Manual.md)
- [Privacy Statement](docs/PRIVACY.md)
- [Security Policy](docs/SECURITY.md)
- [Chrome Web Store submission pack](docs/STORE_LISTING.md)

## License

MIT. See [LICENSE](LICENSE).
