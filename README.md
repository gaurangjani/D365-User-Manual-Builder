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

## Load extension in Chrome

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
