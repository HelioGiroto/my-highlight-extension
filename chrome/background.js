'use strict';

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'hl-badge' && sender.tab) {
    const text = msg.count > 0 ? String(msg.count) : '';
    chrome.action.setBadgeText({ text: text, tabId: sender.tab.id });
    if (msg.count > 0) {
      chrome.action.setBadgeBackgroundColor({ color: '#f5a623', tabId: sender.tab.id });
    }
  }
});
