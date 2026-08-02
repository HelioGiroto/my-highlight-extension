'use strict';

browser.browserAction.onClicked.addListener((tab) => {
  if (tab && tab.id != null) {
    browser.tabs.sendMessage(tab.id, { type: 'hl-highlight' }).catch(() => {});
  }
});

browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'hl-badge' && sender.tab) {
    const text = msg.count > 0 ? String(msg.count) : '';
    browser.browserAction.setBadgeText({ text: text, tabId: sender.tab.id }).catch(() => {});
    if (msg.count > 0) {
      browser.browserAction.setBadgeBackgroundColor({ color: '#f5a623', tabId: sender.tab.id }).catch(() => {});
    }
  }
});

function showPageAction(tabId, url) {
  if (tabId == null) return;
  if (url && !/^(https?|file):/i.test(url)) return;
  browser.pageAction.show(tabId).catch(() => {});
}

browser.tabs.query({}).then((tabs) => {
  for (const t of tabs) showPageAction(t.id, t.url);
}).catch(() => {});

browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') showPageAction(tabId, tab.url);
});

browser.tabs.onActivated.addListener((info) => {
  showPageAction(info.tabId);
});

browser.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === browser.windows.WINDOW_ID_NONE) return;
  browser.tabs.query({ active: true, windowId: windowId }).then((tabs) => {
    const t = tabs[0];
    if (t) showPageAction(t.id, t.url);
  }).catch(() => {});
});
