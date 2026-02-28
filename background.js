// background.js

const STORAGE_KEYS = {
  MODE: "mode",              // "tabId" | "urlPattern"
  TAB_ID: "tabId",           // number
  URL_PATTERN: "urlPattern", // string like https://example.com/*
  INTERVAL_MIN: "intervalMin"// number (minutes), >= 0.1
};

const DEFAULTS = {
  mode: "urlPattern",
  tabId: null,
  urlPattern: "",
  intervalMin: 1
};

async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULTS, (items) => resolve(items));
  });
}

function setAlarm(intervalMin) {
  if (!intervalMin || intervalMin < 0.1) intervalMin = 1;
  chrome.alarms.clearAll(() => {
    chrome.alarms.create("autoRefresh", { periodInMinutes: Number(intervalMin) });
    // Trigger one immediate refresh after (re)config
    chrome.alarms.create("autoRefreshImmediate", { when: Date.now() + 1000 });
  });
}

async function refreshByTabId(tabId) {
  if (!tabId && tabId !== 0) return;
  try {
    // Ensure the tab still exists
    const tab = await chrome.tabs.get(tabId);
    if (tab && tab.id >= 0) {
      await chrome.tabs.reload(tab.id, { bypassCache: true });
    }
  } catch (e) {
    // Tab might be gone; ignore
    // console.debug("Tab not found:", e);
  }
}

async function refreshByUrlPattern(pattern) {
  if (!pattern) return;
  // Convert match pattern like https://example.com/* into regex
  const regex = globToRegex(pattern);
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach((t) => {
      if (t.url && regex.test(t.url)) {
        chrome.tabs.reload(t.id, { bypassCache: true });
      }
    });
  });
}

// Very simple glob -> regex converter for patterns like * and ?
// e.g., https://example.com/* -> /^https:\/\/example\.com\/.*$/i
function globToRegex(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&")
                      .replace(/\*/g, ".*")
                      .replace(/\?/g, ".");
  return new RegExp("^" + escaped + "$", "i");
}

async function runRefreshNow() {
  const { mode, tabId, urlPattern } = await getSettings();
  if (mode === "tabId" && tabId) {
    await refreshByTabId(Number(tabId));
  } else if (mode === "urlPattern" && urlPattern) {
    await refreshByUrlPattern(urlPattern);
  }
}

// Alarm listeners
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "autoRefresh" || alarm.name === "autoRefreshImmediate") {
    await runRefreshNow();
  }
});

// Command listener (keyboard shortcut)
chrome.commands.onCommand.addListener(async (command) => {
  if (command === "refresh-now") {
    await runRefreshNow();
  }
});

// On install/update: seed defaults and set alarm
chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  setAlarm(settings.intervalMin);
});

// Respond to options changes (from options page or popup)
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync") return;
  if (changes[STORAGE_KEYS.INTERVAL_MIN]) {
    setAlarm(changes[STORAGE_KEYS.INTERVAL_MIN].newValue);
  }
});
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.action === "refreshNow") {
    runRefreshNow().then(() => sendResponse({ ok: true }));
    return true; // keep channel open for async
  }
});