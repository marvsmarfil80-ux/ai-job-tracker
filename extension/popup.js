(function () {
  var api = window.SaveJobApi;
  var MIN_SELECTION = 200;
  var MAX_PAGE_TEXT = 4000;
  var MAX_URL = 2000;
  var DUPLICATE_TEXT = "Job already exists";

  var el = function (id) {
    return document.getElementById(id);
  };

  var notice = el("notice");
  var noticeLabel = el("noticeLabel");
  var noticeText = el("noticeText");
  var sourceBlock = el("sourceBlock");
  var sourceLabel = el("sourceLabel");
  var charCount = el("charCount");
  var extractBtn = el("extractBtn");
  var draftForm = el("draftForm");
  var titleInput = el("title");
  var company = el("company");
  var companyHint = el("companyHint");
  var description = el("description");
  var pageUrl = el("pageUrl");
  var saveBtn = el("saveBtn");
  var clearBtn = el("clearBtn");
  var savedLink = el("savedLink");

  var pageInfo = null;
  var busy = false;

  function collectPageText() {
    var MIN = 200;
    function clean(value) {
      return String(value || "")
        .replace(/\r/g, "")
        .replace(/[ \t\f\v\u00a0]+/g, " ")
        .replace(/ ?\n ?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }
    var selected = clean(window.getSelection ? window.getSelection().toString() : "");
    if (selected.length >= MIN) {
      return { source: "selection", text: selected };
    }
    var main = document.querySelector("main") || document.querySelector("article");
    if (main) {
      var mainText = clean(main.innerText);
      if (mainText.length >= MIN) {
        return { source: "main", text: mainText };
      }
    }
    return { source: "body", text: clean(document.body ? document.body.innerText : "") };
  }

  function showNotice(kind, label, text) {
    notice.className = kind ? "notice " + kind : "notice";
    noticeLabel.textContent = label;
    noticeText.textContent = text;
    notice.hidden = false;
  }

  function hideNotice() {
    notice.hidden = true;
  }

  function updateRule() {
    var missingCompany = company.value.trim() === "";
    companyHint.hidden = !missingCompany;
    saveBtn.disabled = busy || missingCompany || titleInput.value.trim() === "";
  }

  function showSource() {
    sourceBlock.hidden = false;
    draftForm.hidden = true;
    savedLink.hidden = true;
  }

  function showDraft(draft) {
    titleInput.value = draft.title || "";
    company.value = draft.company || "";
    description.value = draft.description || "";
    pageUrl.value = draft.url || "";
    sourceBlock.hidden = true;
    draftForm.hidden = false;
    savedLink.hidden = true;
    updateRule();
  }

  async function loadDraft() {
    try {
      var stored = await chrome.storage.session.get("draft");
      var draft = stored.draft;
      if (draft && typeof draft === "object" && typeof draft.url === "string") {
        return draft;
      }
    } catch (error) {
      return null;
    }
    return null;
  }

  async function saveDraft() {
    try {
      await chrome.storage.session.set({
        draft: {
          title: titleInput.value,
          company: company.value,
          description: description.value,
          url: pageUrl.value
        }
      });
    } catch (error) {
      return;
    }
  }

  async function clearDraft() {
    try {
      await chrome.storage.session.remove("draft");
    } catch (error) {
      return;
    }
  }

  function setUnreadable(text) {
    pageInfo = null;
    sourceLabel.textContent = "No text to send";
    charCount.textContent = "";
    extractBtn.disabled = true;
    showNotice("error", "Error", text);
  }

  async function readPage() {
    pageInfo = null;
    sourceLabel.textContent = "Reading the page...";
    charCount.textContent = "";
    extractBtn.disabled = true;

    var tab;
    try {
      var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      tab = tabs[0];
    } catch (error) {
      setUnreadable("Could not read this page.");
      return;
    }

    var url = tab && typeof tab.url === "string" ? tab.url : "";
    if (!/^https?:\/\//i.test(url)) {
      setUnreadable("This page cannot be read. Open a job listing on a normal web page.");
      return;
    }
    if (url.length > MAX_URL) {
      setUnreadable("The page address is too long.");
      return;
    }

    var found;
    try {
      var results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: collectPageText
      });
      found = results && results[0] ? results[0].result : null;
    } catch (error) {
      setUnreadable("Could not read this page.");
      return;
    }

    if (!found || typeof found.text !== "string" || found.text === "") {
      setUnreadable("No readable text was found on this page.");
      return;
    }

    var total = found.text.length;
    var text = found.text.slice(0, MAX_PAGE_TEXT).trim();
    pageInfo = { url: url, text: text };

    if (found.source === "selection") {
      sourceLabel.textContent = "Using your selection";
    } else if (found.source === "main") {
      sourceLabel.textContent = "Using the page's main content";
    } else {
      sourceLabel.textContent = "Using the whole page";
    }

    if (total > MAX_PAGE_TEXT) {
      charCount.textContent =
        "Sending " + text.length.toLocaleString("en-US") + " of " +
        total.toLocaleString("en-US") + " characters";
    } else {
      charCount.textContent = "Sending " + text.length.toLocaleString("en-US") + " characters";
    }
    extractBtn.disabled = false;
  }

  function handleError(error, from) {
    var kind = error && error.kind;
    var status = error && error.status;
    var message =
      error && typeof error.message === "string" && error.message !== ""
        ? error.message
        : "Something went wrong.";

    if (kind === "notconfigured") {
      showNotice("warn", "Setup needed", message);
      if (from === "extract") {
        extractBtn.disabled = true;
      }
      return;
    }
    if (kind === "network") {
      showNotice("error", "Error", message);
      return;
    }
    if (kind === "http" && status === 409) {
      showNotice("warn", "Duplicate", DUPLICATE_TEXT);
      savedLink.hidden = false;
      return;
    }
    if (kind === "http" && status === 429) {
      if (message.indexOf("Daily extraction limit") === 0) {
        showNotice("warn", "Limit", message);
        if (from === "extract") {
          extractBtn.disabled = true;
        }
      } else {
        showNotice("warn", "Busy", message);
      }
      return;
    }
    showNotice("error", "Error", message);
  }

  async function prepare() {
    hideNotice();
    var config = await api.loadConfig();
    var draft = await loadDraft();
    if (draft) {
      showDraft(draft);
      return;
    }
    showSource();
    if (!config.hasKey) {
      sourceLabel.textContent = "No text to send";
      charCount.textContent = "";
      extractBtn.disabled = true;
      showNotice("warn", "Setup needed", "Add your API key in Options first.");
      return;
    }
    await readPage();
  }

  extractBtn.addEventListener("click", async function () {
    if (!pageInfo || busy) {
      return;
    }
    busy = true;
    hideNotice();
    extractBtn.disabled = true;
    showNotice("", "Working", "Extracting with 1 AI call. This can take a few seconds.");
    try {
      var result = await api.request("POST", "/jobs/extract", {
        url: pageInfo.url,
        page_text: pageInfo.text
      });
      var draft = {
        title: result && typeof result.title === "string" ? result.title : "",
        company: result && typeof result.company === "string" ? result.company : "",
        description: result && typeof result.description === "string" ? result.description : "",
        url: pageInfo.url
      };
      showDraft(draft);
      await saveDraft();
      hideNotice();
      if (draft.company === "") {
        showNotice("warn", "Check", "No company was found in the page text. Please fill it in.");
      }
    } catch (error) {
      extractBtn.disabled = false;
      handleError(error, "extract");
    } finally {
      busy = false;
    }
  });

  draftForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    updateRule();
    if (saveBtn.disabled || busy) {
      return;
    }
    busy = true;
    saveBtn.disabled = true;
    hideNotice();

    var body = {
      source: "extension",
      title: titleInput.value.trim(),
      company: company.value.trim(),
      url: pageUrl.value
    };
    var text = description.value.trim();
    if (text !== "") {
      body.description = text;
    }

    try {
      await api.request("POST", "/jobs", body);
      await clearDraft();
      sourceBlock.hidden = true;
      draftForm.hidden = true;
      showNotice("ok", "Saved", "The job was saved.");
      savedLink.hidden = false;
    } catch (error) {
      handleError(error, "save");
    } finally {
      busy = false;
      updateRule();
    }
  });

  clearBtn.addEventListener("click", async function () {
    await clearDraft();
    await prepare();
  });

  function onEdit() {
    updateRule();
    saveDraft();
  }

  titleInput.addEventListener("input", onEdit);
  company.addEventListener("input", onEdit);
  description.addEventListener("input", onEdit);

  prepare();
})();
