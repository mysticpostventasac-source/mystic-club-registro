// Envío real del registro (compartido por las 3 versiones).
// Cada página valida sus campos y luego llama a MysticRegistro.enviar(form).
(function () {
  var LIMITE_TOTAL = 4 * 1024 * 1024;   // Vercel acepta ~4.5 MB por envío
  var LIMITE_PDF = 3 * 1024 * 1024;
  var LADO_MAX = 1800;                  // px del lado mayor de cada foto

  // Reduce cada foto a JPEG ~1800 px. Si el navegador no puede leerla, se envía tal cual.
  function comprimir(file) {
    if (!file.type || file.type.indexOf("image/") !== 0 || !window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function (bmp) {
      var k = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
      var c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (ok) { c.toBlob(ok, "image/jpeg", 0.82); });
    }).then(function (blob) {
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
    }).catch(function () { return file; });
  }

  function enviar(form) {
    var fd = new FormData(form);
    var claves = ["factura1", "factura2", "factura3"];
    var archivos = claves.map(function (k) { var f = fd.get(k); return f && f.size ? f : null; });

    return Promise.all(archivos.map(function (f) { return f ? comprimir(f) : null; })).then(function (listos) {
      var total = 0;
      claves.forEach(function (k, i) {
        fd.delete(k);
        var f = listos[i];
        if (!f) return;
        if (f.type === "application/pdf" && f.size > LIMITE_PDF) throw new Error('El PDF "' + f.name + '" pesa más de 3 MB. Envíe una foto de la factura o un PDF más liviano.');
        total += f.size;
        fd.append(k, f, f.name);
      });
      if (total > LIMITE_TOTAL) throw new Error("Las facturas pesan demasiado en conjunto. Envíe fotos o PDFs más livianos.");
      return fetch("/api/registro", { method: "POST", body: fd });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || !data.ok) throw new Error(data.error || "No pudimos enviar su registro. Intente de nuevo en unos minutos.");
        return data;
      });
    }, function (err) {
      if (err instanceof TypeError) throw new Error("Sin conexión. Revise su internet e intente de nuevo.");
      throw err;
    });
  }

  window.MysticRegistro = { enviar: enviar };
})();
