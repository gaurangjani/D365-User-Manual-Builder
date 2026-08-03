# D365 Manual Builder - Progress Update

Last updated: 2026-08-03

## Current implementation status

### Core platform
- Chrome Extension Manifest V3 architecture implemented.
- React + TypeScript app surfaces implemented:
  - Popup
  - Options
  - Review page
  - Side panel
- Vite build pipeline configured for extension output.

### Recording and capture
- Session lifecycle implemented:
  - Create, start, pause, resume, stop, delete
- Assisted auto-capture implemented during recording:
  - Triggered on click/change/Enter/Tab
  - Interaction queueing added for reliability during rapid user actions
- Manual capture button retained.
- Visible recording indicator implemented and synced with session state.

### D365 context detection
- Safe DOM-based metadata extraction implemented:
  - Page title
  - Form/header hints
  - Detected element label
  - Detected element role
- URL sanitisation implemented.
- Sensitive field warning hints implemented.

### Review and redaction
- Review screen supports:
  - Edit title/instruction/notes per step
  - Redaction rectangle drawing
  - Redaction persistence into screenshot data
  - Step deletion with automatic renumbering

### Export
- Export supported from popup and review page:
  - Markdown
  - HTML
  - Word (DOCX)
  - PDF
- Optional export-field controls implemented in Options:
  - Include Element
  - Include Role
  - Include URL
- MV3-safe download flow implemented (no `URL.createObjectURL` usage in service worker).
- HTML export MIME fixed to save correctly as `.html`.
- PDF screenshot sizing improved with aspect-ratio-preserving layout.

### Security and privacy posture
- Local-first storage (`chrome.storage.local`).
- No credential/token/cookie/localStorage/sessionStorage capture.
- No external upload path enabled by default.
- Explicit user-controlled recording flow only.

### Quality and tooling
- ESLint + Prettier configured.
- Unit tests implemented and passing for key services:
  - URL sanitisation
  - Markdown export
  - Recording step deletion/renumbering
- Build and tests are passing.

## Recommended next steps

1. Add richer D365-specific control metadata mapping for Finance and model-driven app patterns.
2. Improve DOCX/PDF templates (branding, table of contents, page headers/footers, consistent screenshot sizing rules).
3. Add export profile presets (e.g., "Trainer", "Support", "Audit-safe").
4. Add optional structured redaction presets and reusable masking templates.
5. Introduce end-to-end extension tests (Playwright) for key recording and export flows.
6. Add release workflow (version bump, changelog, package artifact generation).

## Where to resume next session

Start from:
- `src/background/serviceWorker.ts` for orchestration and export behavior
- `src/review/ReviewApp.tsx` for review UX enhancements
- `src/services/export*Service.ts` for output formatting improvements
- `src/options/OptionsApp.tsx` for configurable behavior toggles
