// Versión de vista previa (enlaces de claude.ai): no envía nada y muestra los avisos de demo.
(function () {
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-demo]").forEach(function (el) { el.hidden = false; });
  });
  window.MysticRegistro = {
    enviar: function () { return new Promise(function (ok) { setTimeout(function () { ok({ ok: true, demo: true }); }, 900); }); }
  };
})();
