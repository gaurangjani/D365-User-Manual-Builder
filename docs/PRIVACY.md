# Privacy Statement

## Data handling principles

- Recording starts only when the user explicitly starts a session.
- Captured data is stored locally in the browser extension storage.
- No default external transfer of screenshots or session content.
- No collection of credentials or authentication artifacts.

## Data captured

When a user captures a step, the extension stores:

- Screenshot of visible tab (user-triggered capture only).
- Page title and sanitised URL.
- Basic detected UI metadata (role/label/action type).
- User-authored instruction and notes.
- Optional redaction regions and annotations.

## Data not captured

- Password values.
- Browser cookies.
- Tokens.
- localStorage/sessionStorage content.
- Keystroke logs unrelated to step metadata.

## User control

Users can:

- Start, pause, resume, and stop recordings.
- Review, edit, and remove steps.
- Redact screenshot areas before export.
- Export from popup or review page (Markdown, HTML, Word, PDF).
- Toggle optional export metadata fields (Element, Role, URL) in Options.
- Delete recording sessions.
