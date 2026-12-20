const DASHBOARD_TAB_KEY = 'dashboardTabId';

/** Opens the dashboard in a new tab, or focuses the existing one. */
export async function openDashboard(): Promise<number | null> {
  const stored = await chrome.storage.session.get(DASHBOARD_TAB_KEY);
  const existingId = stored[DASHBOARD_TAB_KEY];

  if (typeof existingId === 'number') {
    try {
      const tab = await chrome.tabs.update(existingId, { active: true });
      if (tab) {
        await chrome.windows.update(tab.windowId, { focused: true });
        return existingId;
      }
    } catch {
      // Tab no longer exists; fall through and create a new one.
    }
  }

  const tab = await chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard/index.html') });
  if (tab.id === undefined) return null;
  await chrome.storage.session.set({ [DASHBOARD_TAB_KEY]: tab.id });
  return tab.id;
}

export async function forgetDashboardTab(closedTabId: number): Promise<void> {
  const stored = await chrome.storage.session.get(DASHBOARD_TAB_KEY);
  if (stored[DASHBOARD_TAB_KEY] === closedTabId) {
    await chrome.storage.session.remove(DASHBOARD_TAB_KEY);
  }
}