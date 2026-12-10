# Chrome Web Store submission pack

Use this when filling in the Chrome Web Store Developer Dashboard. Version: **0.2.0**.

## Package

```bash
npm install
npm run build
```

Zip the **contents** of `dist/` (so `manifest.json` is at the zip root). Do not zip the repository.

PowerShell: `Compress-Archive -Path dist\* -DestinationPath d365-manual-builder-0.2.0.zip`

## Listing text

**Name:** D365 Manual Builder

**Short description (max 132 chars):**
Record Dynamics 365 business processes and turn them into editable user manuals with screenshots. Export to Word, PDF, HTML, Markdown.

**Detailed description:**
D365 Manual Builder helps functional consultants, trainers and business users document Microsoft Dynamics 365 processes.

- Record steps while you work in Dynamics 365 (you start and stop recording; nothing is captured silently).
- Automatic screenshots with redaction tools to hide sensitive data.
- Unnecessary clicks (duplicates, empty clicks) are removed automatically.
- Review and edit every section: purpose, why it matters, instructions, notes, validation.
- Optional AI rewrite turns raw steps into business-style manual text using your own provider key (OpenAI, Anthropic, OpenRouter, Google Gemini, OpenCode). Off by default.
- Export to Word (DOCX), PDF, HTML or Markdown.
- Local-first: recordings stay in your browser unless you enable AI rewrite.

**Category:** Productivity  **Language:** English

## Single purpose statement

Record a user's own Dynamics 365 / Power Apps navigation steps with screenshots and generate an editable user manual from them.

## Permission justifications

| Permission | Justification |
| --- | --- |
| `storage`, `unlimitedStorage` | Stores recording sessions, screenshots and settings locally. Screenshots make sessions large. |
| `activeTab`, `tabs` | Finds the active Dynamics 365 tab to start/stop recording, capture a screenshot of the visible tab, and open the Review page. |
| `downloads` | Saves exported manuals (DOCX, PDF, HTML, Markdown) to the user's computer. |
| `sidePanel` | Shows recording controls in Chrome's side panel. |
| `identity` | Optional sign-in (OAuth) for Google Gemini and Microsoft Copilot-compatible providers. Only used when the user chooses provider login. |
| Host `*://*.dynamics.com/*`, `*://*.powerapps.com/*` | Content script that detects the page, labels clicked elements and shows the recording badge on D365 pages. |
| Hosts `api.openai.com`, `api.anthropic.com`, `openrouter.ai`, `generativelanguage.googleapis.com`, `opencode.ai`, `api.opencode.ai`, `*.openai.azure.com` | Calls the AI provider the user selects for the optional AI rewrite. Without these, the browser blocks the request (CORS). |

## Data use disclosures (Privacy tab)

- **Collected:** website content (page titles, element labels, screenshots) processed locally. Authentication information (API keys / OAuth tokens) stored locally.
- **Sent off device:** only when the user enables AI rewrite: draft text (not screenshots) to the user's chosen provider.
- Certify: no selling of user data, no use unrelated to the single purpose, no creditworthiness or lending use.
- **Privacy policy URL:** host `docs/PRIVACY.md` publicly (for example GitHub Pages or a public repository link) and paste the URL.

## Assets you still need to provide

- **Screenshots:** at least 1, ideally 3-5, at 1280x800 (or 640x400). Suggested: popup while recording, Review screen with removed-steps list, Options AI setup, an exported manual.
- **Store icon:** 128x128 PNG. The placeholder `public/icons/icon128.png` works; replace with final branding if desired.
- **Optional:** promo tile 440x280.

## Before every upload

1. Bump `version` in `manifest.json` and `package.json` (the store rejects a repeated version).
2. `npm run build`, then confirm `dist/manifest.json` shows the new version and `dist/icons/` exists.
3. Smoke test the unpacked `dist` build: record, generate, export.
4. Choose visibility: Public, Unlisted, or Private (Google Workspace domain only).
