(function () {
  var api = window.SaveJobApi;
  var MAX_PAGE_TEXT = 4000;
  var MAX_URL = 2000;
  var MAX_EMAIL = 200;
  var MAX_TEXTAREA = 260;
  var DUPLICATE_TEXT = "Job already exists";
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var el = function (id) {
    return document.getElementById(id);
  };

  var notice = el("notice");
  var noticeLabel = el("noticeLabel");
  var noticeText = el("noticeText");
  var stepper = el("stepper");
  var sourceBlock = el("sourceBlock");
  var sourceLabel = el("sourceLabel");
  var charCount = el("charCount");
  var charBar = el("charBar");
  var extractBtn = el("extractBtn");
  var extractSpinner = el("extractSpinner");
  var draftForm = el("draftForm");
  var titleInput = el("title");
  var company = el("company");
  var companyHint = el("companyHint");
  var description = el("description");
  var pageUrl = el("pageUrl");
  var moreOptions = el("moreOptions");
  var applied = el("applied");
  var appliedState = el("appliedState");
  var employerEmail = el("employerEmail");
  var employerHint = el("employerHint");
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

  function normalizeTabUrl(url) {
    var parsed;
    try {
      parsed = new URL(url);
    } catch (error) {
      return url;
    }
    var host = parsed.hostname.toLowerCase();
    if (host === "linkedin.com" || host.slice(-13) === ".linkedin.com") {
      var id = parsed.searchParams.get("currentJobId");
      if (id && /^\d{1,20}$/.test(id)) {
        return "https://www.linkedin.com/jobs/view/" + id + "/";
      }
    }
    return url;
  }

  function tabPageUrl(tab) {
    var url = tab && typeof tab.url === "string" ? tab.url : "";
    if (!/^https?:\/\//i.test(url)) {
      return "";
    }
    return normalizeTabUrl(url);
  }

  async function getActiveTab() {
    try {
      var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return tabs[0] || null;
    } catch (error) {
      return null;
    }
  }

  function errorText(error) {
    return error && typeof error.message === "string" && error.message !== ""
      ? error.message
      : "Something went wrong.";
  }

  function setStep(n) {
    var items = stepper.children;
    for (var i = 0; i < items.length; i++) {
      var number = i + 1;
      items[i].classList.toggle("active", number === n);
      items[i].classList.toggle("done", number < n);
      if (number === n) {
        items[i].setAttribute("aria-current", "step");
      } else {
        items[i].removeAttribute("aria-current");
      }
    }
  }

  function autosize() {
    description.style.height = "auto";
    description.style.height = Math.min(description.scrollHeight, MAX_TEXTAREA) + "px";
  }

  function updateAppliedState() {
    appliedState.textContent = applied.checked ? "On" : "Off";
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
    var email = employerEmail.value.trim();
    var badEmail = email !== "" && (email.length > MAX_EMAIL || !EMAIL_PATTERN.test(email));
    companyHint.hidden = !missingCompany;
    employerHint.hidden = !badEmail;
    saveBtn.disabled = busy || missingCompany || badEmail || titleInput.value.trim() === "";
  }

  function showSource() {
    setStep(1);
    sourceBlock.hidden = false;
    draftForm.hidden = true;
    savedLink.hidden = true;
  }

  function showDraft(draft) {
    titleInput.value = draft.title || "";
    company.value = draft.company || "";
    description.value = draft.description || "";
    pageUrl.value = draft.url || "";
    applied.checked = draft.applied === true;
    employerEmail.value = typeof draft.employerEmail === "string" ? draft.employerEmail : "";
    moreOptions.open = applied.checked || employerEmail.value.trim() !== "";
    updateAppliedState();
    setStep(2);
    sourceBlock.hidden = true;
    draftForm.hidden = false;
    savedLink.hidden = true;
    autosize();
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
          url: pageUrl.value,
          applied: applied.checked,
          employerEmail: employerEmail.value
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
    charBar.hidden = true;
    extractBtn.disabled = true;
    showNotice("error", "Error", text);
  }

  async function readPage(tab, url) {
    pageInfo = null;
    sourceLabel.textContent = "Reading the page...";
    charCount.textContent = "";
    charBar.hidden = true;
    extractBtn.disabled = true;

    if (!tab) {
      setUnreadable("Could not read this page.");
      return;
    }
    if (url === "") {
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
      charBar.max = total;
      charBar.value = text.length;
      charBar.hidden = false;
    } else {
      charCount.textContent = "Sending " + text.length.toLocaleString("en-US") + " characters";
    }
    extractBtn.disabled = false;
  }

  function handleError(error, from) {
    var kind = error && error.kind;
    var status = error && error.status;
    var message = errorText(error);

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
    var tab = await getActiveTab();
    var currentUrl = tabPageUrl(tab);
    var draft = await loadDraft();
    if (draft && (currentUrl === "" || draft.url === currentUrl)) {
      showDraft(draft);
      return;
    }
    if (draft) {
      await clearDraft();
    }
    showSource();
    if (!config.hasKey) {
      sourceLabel.textContent = "No text to send";
      charCount.textContent = "";
      charBar.hidden = true;
      extractBtn.disabled = true;
      showNotice("warn", "Setup needed", "Add your API key in Options first.");
      return;
    }
    await readPage(tab, currentUrl);
  }

  extractBtn.addEventListener("click", async function () {
    if (!pageInfo || busy) {
      return;
    }
    busy = true;
    hideNotice();
    extractBtn.disabled = true;
    extractSpinner.hidden = false;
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
        url: pageInfo.url,
        applied: false,
        employerEmail: ""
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
      extractSpinner.hidden = true;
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

    var job;
    try {
      job = await api.request("POST", "/jobs", body);
    } catch (error) {
      busy = false;
      updateRule();
      handleError(error, "save");
      return;
    }

    await clearDraft();
    var messages = ["The job was saved."];
    var problem = false;

    if (applied.checked) {
      var jobId = job && typeof job.id === "number" ? job.id : null;
      if (jobId === null) {
        problem = true;
        messages.push("The application was not created: the job id is missing.");
      } else {
        try {
          await api.request("POST", "/applications", { job_id: jobId });
          messages.push("The application was created.");
        } catch (error) {
          problem = true;
          messages.push("The application was not created: " + errorText(error));
        }
      }
    }

    var email = employerEmail.value.trim().toLowerCase();
    if (email !== "") {
      try {
        await api.request("POST", "/allowed-senders", { sender: email, kind: "application" });
        messages.push("The employer email was added to allowed senders.");
      } catch (error) {
        if (error && error.kind === "http" && error.status === 409) {
          messages.push("The employer email was already in allowed senders.");
        } else {
          problem = true;
          messages.push("The employer email was not added: " + errorText(error));
        }
      }
    }

    setStep(3);
    sourceBlock.hidden = true;
    draftForm.hidden = true;
    showNotice(problem ? "warn" : "ok", "Saved", messages.join(" "));
    savedLink.hidden = false;
    busy = false;
    updateRule();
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
  description.addEventListener("input", function () {
    autosize();
    onEdit();
  });
  employerEmail.addEventListener("input", onEdit);
  applied.addEventListener("change", function () {
    updateAppliedState();
    onEdit();
  });

  prepare();
})();
