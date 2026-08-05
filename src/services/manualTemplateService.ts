import type { RecordingSession } from "../models/types";

export const buildManualHeader = (session: RecordingSession): string => {
  return [
    `# ${session.title || "D365 Process Manual"}`,
    "",
    `- **Process:** ${session.processName || "-"}`,
    `- **System:** ${session.systemType}`,
    `- **Environment:** ${session.environmentName || "-"}`,
    `- **Created:** ${new Date(session.createdAt).toLocaleString()}`,
    `- **Updated:** ${new Date(session.updatedAt).toLocaleString()}`,
    `- **Crafted with:** D365 Manual Builder by [d365finance.uk](https://d365finance.uk)`,
    ""
  ].join("\n");
};
