(function () {
  var api = window.SaveJobApi;
  var form = document.getElementById("optionsForm");
  var backendUrl = document.getElementById("backendUrl");
  var apiKey = document.getElementById("apiKey");
  var keyStatus = document.getElementById("keyStatus");
  var testBtn = document.getElementById("testConnection");
  var saveNotice = document.getElementById("saveNotice");
  var saveNoticeText = document.getElementById("saveNoticeText");
  var connectionNotice = document.getElementById("connectionNotice");
  var connectionNoticeText = document.getElementById("connectionNoticeText");

  function show(box, textEl, kind, text) {
    box.className = kind ? "notice " + kind : "notice";
    textEl.textContent = text;
    box.hidden = false;
  }

  async function refresh() {
    var config = await api.loadConfig();
    backendUrl.value = config.backendUrl;
    keyStatus.hidden = !config.hasKey;
    apiKey.placeholder = config.hasKey ? "Leave empty to keep the saved key" : "";
    return config;
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    saveNotice.hidden = true;
    connectionNotice.hidden = true;

    var url = api.normalizeUrl(backendUrl.value);
    if (!url) {
      show(saveNotice, saveNoticeText, "error", "Only http://127.0.0.1:8000 is supported.");
      return;
    }

    try {
      await api.saveConfig(url, apiKey.value.trim());
    } catch (error) {
      show(saveNotice, saveNoticeText, "error", "Could not save the settings.");
      return;
    }

    apiKey.value = "";
    await refresh();
    show(saveNotice, saveNoticeText, "ok", "Settings saved.");
  });

  testBtn.addEventListener("click", async function () {
    connectionNotice.hidden = true;
    testBtn.disabled = true;
    try {
      try {
        await api.request("GET", "/health", undefined, { noKey: true });
      } catch (error) {
        show(connectionNotice, connectionNoticeText, "error", error.message || "The check failed.");
        return;
      }

      var config = await api.loadConfig();
      if (!config.hasKey) {
        show(
          connectionNotice,
          connectionNoticeText,
          "warn",
          "The backend is running. Save an API key to test it."
        );
        return;
      }

      try {
        await api.request("GET", "/allowed-senders");
        show(connectionNotice, connectionNoticeText, "ok", "Connected. The API key was accepted.");
      } catch (error) {
        if (error.kind === "http" && error.status === 401) {
          show(
            connectionNotice,
            connectionNoticeText,
            "error",
            "The backend is running, but it rejected the API key."
          );
        } else {
          show(connectionNotice, connectionNoticeText, "error", error.message || "The check failed.");
        }
      }
    } finally {
      testBtn.disabled = false;
    }
  });

  refresh();
})();
