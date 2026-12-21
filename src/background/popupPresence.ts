import { POPUP_PORT_NAME } from '../shared/ports';

// In memory on purpose: a service worker restart clears it, and the popup reconnects.
const ports = new Set<chrome.runtime.Port>();

export function isPopupOpen(): boolean {
  return ports.size > 0;
}

export function registerPopupPresence(onChange: () => void): void {
  chrome.runtime.onConnect.addListener((port) => {
    const fromOwnPage = port.sender?.id === chrome.runtime.id && port.sender.url?.startsWith(chrome.runtime.getURL(''));
    if (port.name !== POPUP_PORT_NAME || !fromOwnPage) return;
    ports.add(port);
    onChange();
    port.onDisconnect.addListener(() => {
      ports.delete(port);
      onChange();
    });
  });
}