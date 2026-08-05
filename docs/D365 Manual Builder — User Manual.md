# D365 Manual Builder - User Manual

## 1. Purpose

D365 Manual Builder helps you record process steps in Dynamics 365 and convert them into user manuals with screenshots.

It supports:

- Auto-capture while recording.
- Review/edit of captured steps.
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

## 4. Review and refine steps

Open **Review Steps** from popup/side panel.

For each step you can:

- Edit **Title**
- Edit **Instruction**
- Add **Notes**
- Remove unwanted steps

## 5. Screenshot editing in Review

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

## 6. Export manuals

Export is available from Review (and popup when session has steps):

- Markdown
- HTML
- Word (DOCX)
- PDF

Export branding includes the clickable `d365finance.uk` link.

## 7. Options and output controls

In **Options**, configure:

- Assisted auto-capture
- Recording badge visibility
- Auto-suggested instruction text
- Export metadata toggles:
  - Include Element
  - Include Role
  - Include URL

If a toggle is disabled, that metadata is not included in export output.

## 8. Security and privacy

- Local-first storage (no default external upload).
- No credential/token/cookie capture.
- Redact sensitive data before sharing exports.

See:

- [`PRIVACY.md`](PRIVACY.md)
- [`SECURITY.md`](SECURITY.md)

## 9. Troubleshooting

### Notes not saving or quota errors

- Ensure you are on latest build.
- Reload the extension after updates.
- Keep very large sessions split into smaller recordings when practical.

### UI not reflecting latest changes

- Rebuild: `npm run build`
- Reload extension in `chrome://extensions`
- Reopen popup/review tab

## 10. Best practices

- Record one business process per session.
- Keep step titles action-oriented.
- Use notes for context and business rules.
- Redact sensitive values before exporting.
- Review all steps before distribution.
