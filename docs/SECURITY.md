# Security Policy

## Security posture

D365 Manual Builder is designed with enterprise-safe defaults:

- User-initiated recording only.
- No silent tracking.
- No credential collection.
- No token/cookie/session/localStorage capture.
- No external upload by default.
- Local-first storage.

## Responsible use

- Capture only process-relevant information.
- Redact sensitive content before export.
- Check the element name and the page URL (shown once, on the first step) before sharing an export.
- Validate manuals before distribution.

## Reporting vulnerabilities

If you discover a security issue, create a private report to the project maintainers with:

1. Impact summary.
2. Reproduction steps.
3. Affected version(s).
4. Suggested remediation.
