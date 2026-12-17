/*! Netzcheck widget – https://funkloch-check.de
 * Turns <div class="netzcheck-widget" data-…> into an iframe showing mobile coverage
 * at an address. Sets no cookies and sends nothing but the iframe request.
 * The link inside the div stays in place as the visible credit.
 */
(function () {
  var s = document.currentScript;
  var origin = s ? new URL(s.src).origin : "https://funkloch-check.de";
  var frames = [];

  function mount(el) {
    if (el.getAttribute("data-netzcheck-ready")) return;
    el.setAttribute("data-netzcheck-ready", "1");
    var d = el.dataset;
    var q = new URLSearchParams({
      l: d.locale || "de-de",
      a: d.address || "",
      lat: d.lat || "",
      lon: d.lon || "",
      t: d.theme === "dark" ? "dark" : "light",
    });
    var f = document.createElement("iframe");
    f.src = origin + "/embed/?" + q.toString();
    f.title = (el.querySelector("a") || {}).textContent || "Netzcheck";
    f.loading = "lazy";
    f.width = "100%";
    f.height = "300";
    f.style.cssText = "display:block;border:0;width:100%;max-width:" + (d.width || "400") + "px;";
    el.insertBefore(f, el.firstChild);
    var a = el.querySelector("a");
    if (a) a.style.cssText = "display:inline-block;margin-top:4px;font-size:13px;" + (a.style.cssText || "");
    frames.push(f);
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== origin || !e.data || e.data.type !== "netzcheck:height") return;
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) frames[i].height = String(Math.ceil(e.data.height));
    }
  });

  function init() {
    var els = document.querySelectorAll(".netzcheck-widget");
    for (var i = 0; i < els.length; i++) mount(els[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
