import type { SystemType } from "../models/types";

export const detectSystemTypeFromUrl = (url: string): SystemType => {
  const normalised = url.toLowerCase();
  if (normalised.includes("operations.dynamics.com")) {
    return "D365_FINANCE";
  }
  if (normalised.includes(".crm.dynamics.com") || normalised.includes(".dynamics.com/main.aspx")) {
    return "D365_CE";
  }
  if (normalised.includes(".powerapps.com")) {
    return "D365_CE";
  }
  return "UNKNOWN";
};
