import type { ExtensionSettings } from "../models/types";

interface AuthResult {
  accessToken: string;
  expiresAt: string;
}

const launchWebAuthFlow = (url: string): Promise<string> =>
  new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow({ url, interactive: true }, (redirectedTo) => {
      const lastError = chrome.runtime.lastError;
      if (lastError) {
        reject(new Error(lastError.message));
        return;
      }
      if (!redirectedTo) {
        reject(new Error("Login flow did not return a redirect URL."));
        return;
      }
      resolve(redirectedTo);
    });
  });

const parseTokenFromRedirect = (redirectedTo: string): AuthResult => {
  const hashPart = redirectedTo.split("#")[1] ?? "";
  const params = new URLSearchParams(hashPart);
  const accessToken = params.get("access_token") ?? "";
  const expiresIn = Number(params.get("expires_in") ?? "3600");
  if (!accessToken) {
    throw new Error("Provider login did not return an access token.");
  }
  const expiresAt = new Date(Date.now() + Math.max(60, expiresIn) * 1000).toISOString();
  return { accessToken, expiresAt };
};

const toScopeParam = (scopeText: string, fallback: string): string => {
  const merged = scopeText.trim() || fallback;
  return merged
    .split(/[,\s]+/)
    .filter(Boolean)
    .join(" ");
};

const loginWithGoogle = async (settings: ExtensionSettings): Promise<AuthResult> => {
  if (!settings.googleClientId.trim()) {
    throw new Error("Google client ID is required for provider login.");
  }
  const redirectUri = chrome.identity.getRedirectURL("google-oauth");
  const scope = toScopeParam(
    settings.googleScopes,
    "https://www.googleapis.com/auth/generative-language"
  );
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", settings.googleClientId.trim());
  authUrl.searchParams.set("response_type", "token");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", scope);
  authUrl.searchParams.set("prompt", "consent");
  const redirectedTo = await launchWebAuthFlow(authUrl.toString());
  return parseTokenFromRedirect(redirectedTo);
};

const loginWithMicrosoft = async (settings: ExtensionSettings): Promise<AuthResult> => {
  if (!settings.microsoftClientId.trim()) {
    throw new Error("Microsoft client ID is required for provider login.");
  }
  const tenant = settings.microsoftTenantId.trim() || "common";
  const redirectUri = chrome.identity.getRedirectURL("microsoft-oauth");
  const scope = toScopeParam(
    settings.microsoftScopes,
    "https://graph.microsoft.com/User.Read openid profile offline_access"
  );
  const authUrl = new URL(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`);
  authUrl.searchParams.set("client_id", settings.microsoftClientId.trim());
  authUrl.searchParams.set("response_type", "token");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", scope);
  authUrl.searchParams.set("prompt", "select_account");
  const redirectedTo = await launchWebAuthFlow(authUrl.toString());
  return parseTokenFromRedirect(redirectedTo);
};

export const aiAuthService = {
  async login(settings: ExtensionSettings): Promise<AuthResult> {
    if (settings.aiProvider === "google_gemini") {
      return loginWithGoogle(settings);
    }
    if (settings.aiProvider === "microsoft_copilot") {
      return loginWithMicrosoft(settings);
    }
    throw new Error("Provider login is currently supported only for Google Gemini and Microsoft Copilot.");
  }
};

