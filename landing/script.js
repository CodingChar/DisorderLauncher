// Enlaza los botones de descarga con los archivos de la última versión publicada (Windows y Linux).
// Los botones ya apuntan a "releases/latest/download/<nombre fijo>", que GitHub resuelve siempre a la última
// versión sin usar la API; esta consulta solo añade el número de versión, el tamaño y el SHA-256.
(function () {
  "use strict";

  var REPO = "CodingChar/DisorderLauncher";
  var buttons = Array.prototype.slice.call(document.querySelectorAll("a[data-asset]"));
  var hashNote = document.getElementById("hash-note");
  var KIND = { exe: "Instalador .exe", AppImage: "AppImage", deb: "Paquete .deb" };

  // En Linux, el botón de Linux va primero (sin ocultar el de Windows).
  var isLinux = /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent);
  if (isLinux) {
    Array.prototype.forEach.call(document.querySelectorAll(".cta, .dl-list"), function (group) {
      var linux = group.querySelectorAll('a[data-os="linux"]');
      for (var i = linux.length - 1; i >= 0; i--) group.insertBefore(linux[i], group.firstChild);
    });
  }

  function fmtSize(bytes) {
    return (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " MB";
  }

  function kindOf(name) {
    var ext = name.slice(name.lastIndexOf(".") + 1);
    return KIND[ext] || ext;
  }

  function addHash(asset) {
    // GitHub publica el SHA-256 de cada archivo como "sha256:<hex>".
    if (!asset.digest || asset.digest.indexOf("sha256:") !== 0) return;
    var line = document.createElement("p");
    var code = document.createElement("code");
    code.textContent = asset.digest.slice(7);
    line.textContent = "SHA-256 de " + asset.name + ": ";
    line.appendChild(code);
    hashNote.appendChild(line);
    hashNote.hidden = false;
  }

  fetch("https://api.github.com/repos/" + REPO + "/releases/latest", {
    headers: { Accept: "application/vnd.github+json" },
    cache: "no-cache"
  })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("sin versiones")); })
    .then(function (release) {
      var assets = release.assets || [];
      var version = String(release.tag_name || "").replace(/^v/i, "");
      var seen = {};
      buttons.forEach(function (button) {
        var name = button.getAttribute("data-asset");
        var asset = assets.filter(function (a) { return a.name === name; })[0];
        if (!asset) return; // se queda el enlace fijo
        button.href = asset.browser_download_url;
        var meta = button.querySelector("[data-meta]");
        if (meta) meta.textContent = (version ? "Versión " + version + " · " : "") + kindOf(name) + " · " + fmtSize(asset.size);
        if (!seen[name]) { seen[name] = true; addHash(asset); }
      });
    })
    .catch(function () { /* se quedan los enlaces fijos a la última versión */ });
})();
