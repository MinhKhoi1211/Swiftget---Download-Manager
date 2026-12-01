const BRIDGE_URL = "http://127.0.0.1:47821";

async function isBridgeAlive() {
  try {
    const res = await fetch(`${BRIDGE_URL}/health`, { method: "GET" });
    return res.ok;
  } catch {
    return false;
  }
}

async function sendToSwiftGet({ url, fileName, referrer, totalBytes }) {
  const res = await fetch(`${BRIDGE_URL}/enqueue`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      fileName: fileName || null,
      referrer: referrer || null,
      totalBytes: totalBytes > 0 ? totalBytes : 0,
      segments: 8
    })
  });
  if (res.ok) {
    const { syncedCount = 0 } = await chrome.storage.local.get("syncedCount");
    await chrome.storage.local.set({ syncedCount: syncedCount + 1 });
  }
  return res.ok;
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get("interceptEnabled");
  if (existing.interceptEnabled === undefined) {
    await chrome.storage.local.set({ interceptEnabled: true, syncedCount: 0 });
  }

  chrome.contextMenus.create({
    id: "download-with-swiftget",
    title: "Download with SwiftGet",
    contexts: ["link"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId === "download-with-swiftget" && info.linkUrl) {
    await sendToSwiftGet({
      url: info.linkUrl,
      referrer: info.pageUrl || ""
    });
  }
});

chrome.downloads.onCreated.addListener(async (item) => {
  const { interceptEnabled = true } = await chrome.storage.local.get("interceptEnabled");
  if (!interceptEnabled) return;

  const url = item.finalUrl || item.url;
  if (!url || !/^https?:\/\//i.test(url)) return;

  // Only intercept if SwiftGet desktop app is running
  const alive = await isBridgeAlive();
  if (!alive) return;

  const fileName = item.filename ? item.filename.split(/[\\/]/).pop() : "";
  const ok = await sendToSwiftGet({
    url,
    fileName,
    referrer: item.referrer || "",
    totalBytes: item.totalBytes || 0
  });

  if (ok) {
    chrome.downloads.cancel(item.id, () => {
      chrome.downloads.erase({ id: item.id });
    });
  }
});
