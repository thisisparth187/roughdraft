const form = document.getElementById("key-form");
const input = document.getElementById("api-key");
const toggleBtn = document.getElementById("toggle-key");
const saveBtn = document.getElementById("save-btn");
const message = document.getElementById("message");
const statusRow = document.getElementById("status-row");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const keyMask = document.getElementById("key-mask");

function maskKey(key) {
  if (key.length <= 8) {
    return key.slice(0, 2) + "••••";
  }
  return key.slice(0, 4) + "••••••••" + key.slice(-4);
}

function setMessage(text, type) {
  message.textContent = text;
  message.className = "message" + (type ? " " + type : "");
}

function setKeyVisible(visible) {
  input.type = visible ? "text" : "password";
  toggleBtn.textContent = visible ? "Hide" : "Show";
  toggleBtn.setAttribute("aria-label", visible ? "Hide API key" : "Show API key");
  toggleBtn.setAttribute("aria-pressed", visible ? "true" : "false");
}

function renderSavedKey(key) {
  const hasKey = Boolean(key);
  statusDot.classList.toggle("saved", hasKey);
  statusText.textContent = hasKey ? "Key saved" : "No key saved yet";
  keyMask.textContent = hasKey ? maskKey(key) : "";
  keyMask.hidden = !hasKey;
}

function loadKey() {
  chrome.storage.local.get("geminiKey", (result) => {
    if (chrome.runtime.lastError) {
      setMessage("Could not read saved key. " + chrome.runtime.lastError.message, "error");
      return;
    }
    renderSavedKey(result.geminiKey || "");
  });
}

toggleBtn.addEventListener("click", () => {
  setKeyVisible(input.type === "password");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const key = input.value.trim();
  if (!key) {
    setMessage("Paste your Gemini API key first.", "error");
    input.focus();
    return;
  }

  saveBtn.disabled = true;
  setMessage("", "");

  chrome.storage.local.set({ geminiKey: key }, () => {
    saveBtn.disabled = false;
    if (chrome.runtime.lastError) {
      setMessage("Could not save key. " + chrome.runtime.lastError.message, "error");
      return;
    }
    input.value = "";
    setKeyVisible(false);
    renderSavedKey(key);
    setMessage("Key saved.", "ok");
  });
});

loadKey();
