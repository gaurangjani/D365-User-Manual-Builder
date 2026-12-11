# Chrome Web Store submission pack

Use this when filling in the Chrome Web Store Developer Dashboard. Version: **0.3.0**.

## Package

```bash
npm install
npm run build
```

Zip the **contents** of `dist/` (so `manifest.json` is at the zip root). Do not zip the repository.

PowerShell: `Compress-Archive -Path dist\* -DestinationPath d365-manual-builder-0.3.0.zip`

## Listing text

**Name:** D365 Manual Builder

**Short description (max 132 chars; this one is 123):**
Record Dynamics 365 steps and turn them into editable user manuals with screenshots. Export to Word, PDF, HTML or Markdown.

**Detailed description:**
D365 Manual Builder helps functional consultants, trainers and business users document Microsoft Dynamics 365 processes.

- Record steps while you work in Dynamics 365 (you start and stop recording; nothing is captured silently).
- Automatic screenshots with redaction tools to hide sensitive data.
- Repeated clicks are removed automatically, and the optional AI pass can drop accidental clicks while keeping navigation steps.
- Review and edit every section: purpose, why it matters, instructions, notes, validation.
- Optional AI rewrite turns raw steps into business-style manual text using your own provider key (OpenAI, Anthropic, OpenRouter, Google Gemini, OpenCode). Off by default. Optionally look up Microsoft Learn to improve accuracy.
- Export to Word (DOCX), PDF, HTML or Markdown.
- Local-first: recordings stay in your browser unless you enable AI rewrite.

**Category:** Productivity  **Language:** English

## Single purpose statement

Record a user's own Dynamics 365 / Power Apps navigation steps with screenshots and generate an editable user manual from them.

## Permission justifications

| Permission | Justification |
| --- | --- |
| `storage`, `unlimitedStorage` | Stores recording sessions, screenshots and settings locally. Screenshots make sessions large. |
| `activeTab` | Required by `chrome.tabs.captureVisibleTab` to capture a screenshot of the visible tab when the user records a step. Also lets the extension message the active tab to start and stop recording. |
| `downloads` | Saves exported manuals (DOCX, PDF, HTML, Markdown) to the user's computer. |
| `sidePanel` | Shows recording controls in Chrome's side panel. |
| Optional host permission `https://learn.microsoft.com/*` | Optional and off by default. Requested at runtime only if the user selects "Look up Microsoft Learn" in Options. Used to search Microsoft Learn with the process name and a few step names so the optional AI rewrite can be more accurate. No screenshots or page URLs are sent. |
| `identity` | Optional sign-in (OAuth) for Google Gemini and Microsoft Copilot-compatible providers. Only used when the user chooses provider login. |
| Host `*://*.dynamics.com/*`, `*://*.powerapps.com/*` | Content script that detects the page, labels clicked elements and shows the recording badge on D365 pages. |
| Hosts `api.openai.com`, `api.anthropic.com`, `openrouter.ai`, `generativelanguage.googleapis.com`, `opencode.ai`, `api.opencode.ai`, `*.openai.azure.com` | Calls the AI provider the user selects for the optional AI rewrite. Without these, the browser blocks the request (CORS). |

## Data use disclosures (Privacy tab)

- **Collected:** website content (page titles, element labels, screenshots) processed locally. Authentication information (API keys / OAuth tokens) stored locally.
- **Sent off device:** only when the user enables AI rewrite: draft text (not screenshots) to the user's chosen provider.
- Certify: no selling of user data, no use unrelated to the single purpose, no creditworthiness or lending use.
- **Privacy policy URL:** host `docs/PRIVACY.md` publicly (for example GitHub Pages or a public repository link) and paste the URL.

## Store listing links

- **Homepage / official URL:** `https://d365finance.uk` (the site named in the extension's footer; use your own if different).
- **Support URL:** `https://github.com/gaurangjani/D365-User-Manual-Builder/issues`
- **Privacy policy URL:** public link to `docs/PRIVACY.md`, e.g. `https://github.com/gaurangjani/D365-User-Manual-Builder/blob/main/docs/PRIVACY.md` (the repository must be public for reviewers to open it; otherwise host the text elsewhere).

## 0.3.0 update notes

- New optional host permission `learn.microsoft.com` (requested at runtime, not at install, so existing users are not prompted on update).
- New Options choice "Look up Microsoft Learn". Update the **Privacy practices** tab: mention that, when the user opts in, the process name and step names are sent to Microsoft Learn search.

## Remote code

Select **No, I am not using remote code**. All JavaScript is bundled in the package. The AI provider calls send and receive data only; no code is downloaded or evaluated.

## Data usage checkboxes (Privacy tab)

Tick, to be conservative: **Website content** (page titles, element labels, screenshots), **User activity** (recorded clicks and steps), **Authentication information** (API keys and OAuth tokens stored locally), and **Web history** (sanitised page URLs stored with steps). Leave the others unticked. Then tick all three certifications.

## Distribution tab

- **Pricing:** Free.
- **Regions:** All regions (or restrict to your own).
- **Visibility:** Public, Unlisted (link only) or Private (your Google Workspace domain). For an internal company tool, Unlisted or Private is usually best.

## Instructions for reviewers ("Test instructions")

Paste into the dashboard:

> The extension only records on Microsoft Dynamics 365 / Power Apps pages (*.dynamics.com, *.powerapps.com), which require a licensed tenant login. Without one, you can still verify the UI: click the toolbar icon, open Options (AI rewrite is off by default and needs no account), and open the Review page. To test recording: sign in to any Dynamics 365 environment, click the extension icon, create a session, press Start, click through a few records, press Stop, open Review, click Generate Manual Draft, then export to Markdown/HTML/Word/PDF. AI rewrite is optional: it needs the reviewer's own API key for a provider such as OpenRouter, and sends draft text (never screenshots) to that provider only.

## Assets you still need to provide

- **Screenshots:** at least 1, ideally 3-5, at 1280x800 (or 640x400). Suggested: popup while recording, Review screen with removed-steps list, Options AI setup, an exported manual.
- **Store icon:** 128x128 PNG. The placeholder `public/icons/icon128.png` works; replace with final branding if desired.
- **Optional:** promo tile 440x280.

## Before every upload

1. Bump `version` in `manifest.json` and `package.json` (the store rejects a repeated version).
2. `npm run build`, then confirm `dist/manifest.json` shows the new version and `dist/icons/` exists.
3. Smoke test the unpacked `dist` build: record, generate, export.
4. Choose visibility: Public, Unlisted, or Private (Google Workspace domain only).

## Review history

- **0.2.0 rejected (Use of Permissions, "Purple Potassium"):** the `tabs` permission was requested but unused. The code never reads a tab's `url`, `title` or `favIconUrl`, so `tabs` was removed in 0.2.1. Remaining permissions (`storage`, `unlimitedStorage`, `activeTab`, `downloads`, `sidePanel`, `identity`) were each checked against the code.
