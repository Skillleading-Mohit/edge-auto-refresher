const defaults = {
  mode: "urlPattern",
  tabId: "",
  urlPattern: "",
  intervalMin: 1
};

function toggleRows(mode) {
  document.getElementById("tabIdRow").style.display = mode === "tabId" ? "block" : "none";
  document.getElementById("urlPatternRow").style.display = mode === "urlPattern" ? "block" : "none";
}

function restore() {
  chrome.storage.sync.get(defaults, (cfg) => {
    document.getElementById("mode").value = cfg.mode;
    document.getElementById("tabId").value = cfg.tabId || "";
    document.getElementById("urlPattern").value = cfg.urlPattern || "";
    document.getElementById("intervalMin").value = cfg.intervalMin || 1;
    toggleRows(cfg.mode);
  });
}

document.getElementById("mode").addEventListener("change", (e) => {
  toggleRows(e.target.value);
});

document.getElementById("save").addEventListener("click", () => {
  const mode = document.getElementById("mode").value;
  const tabId = document.getElementById("tabId").value.trim();
  const urlPattern = document.getElementById("urlPattern").value.trim();
  let intervalMin = parseFloat(document.getElementById("intervalMin").value);
  if (isNaN(intervalMin) || intervalMin < 0.1) intervalMin = 1;

  const payload = { mode, intervalMin };
  if (mode === "tabId") payload.tabId = tabId ? Number(tabId) : null;
  else payload.urlPattern = urlPattern;

  chrome.storage.sync.set(payload, () => {
    alert("Saved!");
  });
});

restore();