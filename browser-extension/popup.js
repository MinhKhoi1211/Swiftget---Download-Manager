const statusEl = document.getElementById("status");
const toggleEl = document.getElementById("toggle");
const countEl = document.getElementById("count");

async function init() {
  const { interceptEnabled = true, syncedCount = 0 } = await chrome.storage.local.get([
    "interceptEnabled",
    "syncedCount"
  ]);
  toggleEl.checked = interceptEnabled;
  countEl.textContent = String(syncedCount);

  try {
    const res = await fetch("http://127.0.0.1:47821/health");
    if (res.ok) {
      statusEl.textContent = "Connected";
      statusEl.className = "badge online";
      return;
    }
  } catch {
    // offline
  }
  statusEl.textContent = "App Offline";
  statusEl.className = "badge offline";
}

toggleEl.addEventListener("change", () => {
  chrome.storage.local.set({ interceptEnabled: toggleEl.checked });
});

init();
