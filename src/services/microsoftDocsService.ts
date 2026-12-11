// Optional Microsoft Learn lookup. Used only when the user selects "Look up Microsoft Learn" in
// Options and grants access to learn.microsoft.com. Failures never block manual generation.

export type DocsReference = {
  title: string;
  url: string;
  description: string;
};

export const LEARN_ORIGIN = "https://learn.microsoft.com/*";
const LEARN_HOST = "learn.microsoft.com";
const SEARCH_URL = "https://learn.microsoft.com/api/search";
const REQUEST_TIMEOUT_MS = 8000;
const MAX_DESCRIPTION_LENGTH = 300;

type RawResult = { title?: unknown; url?: unknown; description?: unknown };

const asText = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

const isLearnUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === LEARN_HOST;
  } catch {
    return false;
  }
};

export const microsoftDocsService = {
  async hasAccess(): Promise<boolean> {
    return chrome.permissions.contains({ origins: [LEARN_ORIGIN] });
  },

  async requestAccess(): Promise<boolean> {
    return chrome.permissions.request({ origins: [LEARN_ORIGIN] });
  },

  async search(query: string, preferredPrefixes: string[] = [], limit = 3): Promise<DocsReference[]> {
    const trimmed = query.trim().slice(0, 250);
    if (!trimmed) {
      return [];
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const params = new URLSearchParams({ search: trimmed, locale: "en-us", $top: String(limit * 3) });
      const response = await fetch(`${SEARCH_URL}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      if (!response.ok) {
        return [];
      }
      const data = (await response.json()) as { results?: RawResult[] };
      const results = Array.isArray(data.results) ? data.results : [];
      const references = results
        .map((item) => ({
          title: asText(item.title),
          url: asText(item.url),
          description: asText(item.description).slice(0, MAX_DESCRIPTION_LENGTH)
        }))
        .filter((item) => item.title && isLearnUrl(item.url));
      const preferred = references.filter((item) =>
        preferredPrefixes.some((prefix) => item.url.toLowerCase().startsWith(prefix.toLowerCase()))
      );
      return (preferred.length > 0 ? preferred : references).slice(0, limit);
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
};
