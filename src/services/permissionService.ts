export const permissionService = {
  async hasD365Access(): Promise<boolean> {
    return chrome.permissions.contains({
      origins: ["*://*.dynamics.com/*", "*://*.powerapps.com/*"]
    });
  },
  async requestD365Access(): Promise<boolean> {
    return chrome.permissions.request({
      origins: ["*://*.dynamics.com/*", "*://*.powerapps.com/*"]
    });
  }
};
