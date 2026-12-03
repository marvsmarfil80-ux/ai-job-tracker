(function () {
  var DEFAULT_URL = "http://127.0.0.1:8000";
  var URL_PATTERN = /^http:\/\/127\.0\.0\.1:8000\/?$/;
  var TIMEOUT_MS = 60000;
  var NETWORK_MESSAGE =
    "Could not reach the server. Check that the backend is running, then try again.";

  function normalizeUrl(value) {
    var trimmed = String(value || "").trim();
    if (!URL_PATTERN.test(trimmed)) {
      return null;
    }
    return DEFAULT_URL;
  }

  async function loadConfig() {
    var stored = await chrome.storage.local.get(["backendUrl", "apiKey"]);
    return {
      backendUrl: normalizeUrl(stored.backendUrl) || DEFAULT_URL,
      hasKey: typeof stored.apiKey === "string" && stored.apiKey !== ""
    };
  }

  async function saveConfig(backendUrl, apiKey) {
    var values = { backendUrl: backendUrl };
    if (apiKey !== "") {
      values.apiKey = apiKey;
    }
    await chrome.storage.local.set(values);
  }

  function describeError(status, data) {
    var detail = data && data.detail;
    if (typeof detail === "string" && detail !== "") {
      return detail;
    }
    if (Array.isArray(detail)) {
      var parts = detail
        .map(function (item) {
          return item && typeof item.msg === "string" ? item.msg : "";
        })
        .filter(function (text) {
          return text !== "";
        });
      if (parts.length > 0) {
        return parts.join("; ");
      }
    }
    return "The request failed (status " + status + ").";
  }

  async function request(method, path, body, options) {
    var stored = await chrome.storage.local.get(["backendUrl", "apiKey"]);
    var base = normalizeUrl(stored.backendUrl) || DEFAULT_URL;
    var headers = {};

    if (!(options && options.noKey)) {
      if (typeof stored.apiKey !== "string" || stored.apiKey === "") {
        throw { kind: "notconfigured", message: "Add your API key in Options first." };
      }
      headers["X-API-Key"] = stored.apiKey;
    }
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, TIMEOUT_MS);

    var response;
    try {
      response = await fetch(base + path, {
        method: method,
        headers: headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal
      });
    } catch (error) {
      throw { kind: "network", message: NETWORK_MESSAGE };
    } finally {
      clearTimeout(timer);
    }

    var data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (!response.ok) {
      throw {
        kind: "http",
        status: response.status,
        message: describeError(response.status, data),
        data: data
      };
    }
    return data;
  }

  window.SaveJobApi = {
    normalizeUrl: normalizeUrl,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    request: request
  };
})();
