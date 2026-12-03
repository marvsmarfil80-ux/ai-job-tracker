(function () {
  var el = function (id) {
    return document.getElementById(id);
  };

  var notice = el("notice");
  var noticeLabel = el("noticeLabel");
  var noticeText = el("noticeText");
  var sourceBlock = el("sourceBlock");
  var extractBtn = el("extractBtn");
  var draftForm = el("draftForm");
  var company = el("company");
  var companyHint = el("companyHint");
  var saveBtn = el("saveBtn");
  var clearBtn = el("clearBtn");
  var savedLink = el("savedLink");

  var SAMPLE_COMPANY = "Example Company";

  function showNotice(kind, label, text) {
    notice.className = kind ? "notice " + kind : "notice";
    noticeLabel.textContent = label;
    noticeText.textContent = text;
    notice.hidden = false;
  }

  function updateCompanyRule() {
    var missing = company.value.trim() === "";
    companyHint.hidden = !missing;
    saveBtn.disabled = missing || el("title").value.trim() === "";
  }

  function render() {
    var state = location.hash.slice(1);

    notice.hidden = true;
    sourceBlock.hidden = false;
    draftForm.hidden = true;
    savedLink.hidden = true;
    extractBtn.disabled = false;
    company.value = SAMPLE_COMPANY;

    if (state === "extracting") {
      showNotice("", "Working", "Extracting with 1 AI call. This can take a few seconds.");
      extractBtn.disabled = true;
    } else if (state === "draft") {
      sourceBlock.hidden = true;
      draftForm.hidden = false;
    } else if (state === "nocompany") {
      sourceBlock.hidden = true;
      draftForm.hidden = false;
      company.value = "";
      showNotice("warn", "Check", "No company was found in the page text. Please fill it in.");
    } else if (state === "saved") {
      sourceBlock.hidden = true;
      showNotice("ok", "Saved", "The job was saved.");
      savedLink.hidden = false;
    } else if (state === "duplicate") {
      sourceBlock.hidden = true;
      draftForm.hidden = false;
      showNotice("warn", "Duplicate", "Job already exists");
    } else if (state === "cap") {
      showNotice("warn", "Limit", "Daily extraction limit reached.");
      extractBtn.disabled = true;
    } else if (state === "error") {
      showNotice("error", "Error", "Could not find a job title in this page text.");
    } else if (state === "unreachable") {
      showNotice(
        "error",
        "Error",
        "Could not reach the server. Check that the backend is running, then try again."
      );
    } else if (state === "notconfigured") {
      showNotice("warn", "Setup needed", "Add your API key in Options first.");
      extractBtn.disabled = true;
    }

    updateCompanyRule();
  }

  extractBtn.addEventListener("click", function () {
    location.hash = "#draft";
  });

  clearBtn.addEventListener("click", function () {
    location.hash = "";
  });

  draftForm.addEventListener("submit", function (event) {
    event.preventDefault();
    updateCompanyRule();
    if (!saveBtn.disabled) {
      location.hash = "#saved";
    }
  });

  company.addEventListener("input", updateCompanyRule);
  el("title").addEventListener("input", updateCompanyRule);

  window.addEventListener("hashchange", render);
  render();
})();
