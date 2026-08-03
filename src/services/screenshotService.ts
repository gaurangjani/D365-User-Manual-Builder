export const screenshotService = {
  async captureActiveTab(): Promise<string> {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const activeTab = tabs[0];
    if (!activeTab?.windowId) {
      throw new Error("No active browser tab found.");
    }
    return chrome.tabs.captureVisibleTab(activeTab.windowId, { format: "png" });
  }
};
