import { resolveCaller } from './caller';
import { forgetDashboardTab } from './dashboard';
import { handleRequest } from './router';
import { registerTrackingListeners } from './tracking';

registerTrackingListeners();

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  const caller = resolveCaller(sender, chrome.runtime.id, chrome.runtime.getURL(''));
  void handleRequest(message, caller).then(sendResponse);
  return true; // keep the channel open for the async response
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void forgetDashboardTab(tabId);
});