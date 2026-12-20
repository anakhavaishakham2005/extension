import { forgetDashboardTab } from './dashboard';
import { handleRequest } from './router';

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  // Accept messages from this extension only.
  if (sender.id !== chrome.runtime.id) return false;
  void handleRequest(message).then(sendResponse);
  return true; // keep the channel open for the async response
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void forgetDashboardTab(tabId);
});