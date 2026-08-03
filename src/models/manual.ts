import type { RecordingSession } from "./types";

export interface Manual {
  session: RecordingSession;
  generatedAt: string;
  html?: string;
  markdown?: string;
}
