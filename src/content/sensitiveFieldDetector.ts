const SENSITIVE_KEYWORDS = [
  "password",
  "passcode",
  "token",
  "secret",
  "iban",
  "account number",
  "credit card"
];

export const findSensitiveWarnings = (elementLabel: string, elementRole: string): string[] => {
  const target = `${elementLabel} ${elementRole}`.toLowerCase();
  const hits = SENSITIVE_KEYWORDS.filter((keyword) => target.includes(keyword));
  if (hits.length === 0) {
    return [];
  }
  return [`Potentially sensitive field detected (${hits.join(", ")}). Redact before export.`];
};
