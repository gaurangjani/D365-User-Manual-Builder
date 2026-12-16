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
- Edit or delete any step before export, including the element name and the page URL shown in it.
- Delete recording sessions.

## Optional AI rewrite (third-party processing)

AI rewrite is **off by default**. When a user turns it on in Options and generates a manual:

- The manual draft is sent to the AI provider the user selected (OpenAI, Anthropic, OpenRouter, Google Gemini, OpenCode, or a user-supplied Microsoft Copilot-compatible endpoint). This includes step titles, instructions, notes, page titles and detected element labels. Screenshots are **not** sent.
- The request uses the user's own API key or provider login, stored locally in the browser. The extension author does not receive, proxy or store this data.
- Handling of that data is governed by the chosen provider's own terms and privacy policy.
- Users can avoid all third-party transfer by leaving AI rewrite disabled. Draft generation, step cleanup and export then run entirely in the browser.

## Optional Microsoft Learn lookup

This is **off by default** and only works when AI rewrite is on. If a user selects "Look up Microsoft Learn" in Options:

- Chrome asks the user for permission to access `learn.microsoft.com`. The permission is optional and can be revoked at any time in Chrome's extension settings.
- The extension sends the **process name and a few step names** as search text to Microsoft Learn's public search. No screenshots, notes or page URLs are sent. Microsoft's own privacy statement applies to that request.
- Short result excerpts (title, link, description) are then included in the request to the user's chosen AI provider.
- The other Microsoft Learn choices, "Off" and "Restrict wording", make no network request at all.

## Developer access

The extension has no analytics, telemetry or remote servers operated by the developer.
