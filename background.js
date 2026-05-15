// TabShare Background Service Worker

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getTabGroups') {
    getTabGroupsData().then(sendResponse);
    return true;
  }
  if (message.action === 'importCluster') {
    importCluster(message.cluster).then(sendResponse);
    return true;
  }
  if (message.action === 'getCurrentTabs') {
    getCurrentTabsData().then(sendResponse);
    return true;
  }
});

async function getTabGroupsData() {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groups = await chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT });

    const groupMap = {};
    for (const group of groups) {
      groupMap[group.id] = {
        id: group.id,
        title: group.title || 'Unnamed Group',
        color: group.color,
        tabs: []
      };
    }

    // Ungrouped cluster
    const ungrouped = { id: -1, title: 'Ungrouped Tabs', color: 'grey', tabs: [] };

    for (const tab of tabs) {
      const tabData = {
        url: tab.url,
        title: tab.title,
        favIconUrl: tab.favIconUrl || ''
      };
      if (tab.groupId && tab.groupId !== -1 && groupMap[tab.groupId]) {
        groupMap[tab.groupId].tabs.push(tabData);
      } else {
        ungrouped.tabs.push(tabData);
      }
    }

    const result = Object.values(groupMap).filter(g => g.tabs.length > 0);
    if (ungrouped.tabs.length > 0) result.push(ungrouped);

    return { success: true, groups: result };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

async function getCurrentTabsData() {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    return {
      success: true,
      tabs: tabs.map(t => ({ url: t.url, title: t.title, favIconUrl: t.favIconUrl || '' }))
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

async function importCluster(cluster) {
  try {
    const urls = cluster.tabs.map(t => t.url).filter(u => u && u.startsWith('http'));
    if (urls.length === 0) return { success: false, error: 'No valid URLs found' };

    // Open all tabs
    const createdTabs = [];
    for (const url of urls) {
      const tab = await chrome.tabs.create({ url, active: false });
      createdTabs.push(tab.id);
    }

    // Group them if tabGroups API is available
    if (chrome.tabGroups && createdTabs.length > 0) {
      const groupId = await chrome.tabs.group({ tabIds: createdTabs });
      await chrome.tabGroups.update(groupId, {
        title: cluster.title,
        color: cluster.color || 'blue',
        collapsed: false
      });
    }

    return { success: true, count: createdTabs.length };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
