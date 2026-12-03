(function () {
  var form = document.getElementById("optionsForm");
  var apiKey = document.getElementById("apiKey");
  var keyStatus = document.getElementById("keyStatus");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    keyStatus.hidden = apiKey.value === "";
    apiKey.value = "";
  });
})();
