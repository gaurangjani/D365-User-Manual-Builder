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
- Export metadata toggles:
  - Include Element
  - Include Role
  - Include URL

If a toggle is disabled, that metadata is not included in export output.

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
