/* Nombre visible de la plataforma. Cambiarlo acá actualiza todas las previews
   y mockups que usan [data-brand-name]. Estado: provisorio (TBD, PA-17). */
const BRAND_NAME = "Nombre provisorio (TBD)";

/* Marcas de ejemplo de gimnasios (marca blanca). Solo para previews locales:
   en la app real los valores vienen de la tabla `gimnasio`. */
const GYM_BRANDS = {
  plataforma: { nombre: BRAND_NAME, accent: "#b8f23a", hover: "#c9f765", onAccent: "#0f1405", textDark: "#b8f23a", textLight: "#4d7c0f" },
  norte: { nombre: "Gimnasio Norte (ficticio)", accent: "#ff7a3d", hover: "#ff9563", onAccent: "#1a0b03", textDark: "#ff8a52", textLight: "#b4400c" },
  sur: { nombre: "Gimnasio Sur (ficticio)", accent: "#4cc3ff", hover: "#74d1ff", onAccent: "#04141d", textDark: "#5fcaff", textLight: "#0369a1" }
};

function applyBrandName(root) {
  (root || document).querySelectorAll("[data-brand-name]").forEach(function (el) {
    el.textContent = BRAND_NAME;
  });
}

function applyGymBrand(key) {
  var b = GYM_BRANDS[key] || GYM_BRANDS.plataforma;
  var s = document.documentElement.style;
  var light = document.documentElement.getAttribute("data-theme") === "light";
  s.setProperty("--brand-accent", b.accent);
  s.setProperty("--brand-accent-hover", b.hover);
  s.setProperty("--brand-on-accent", b.onAccent);
  s.setProperty("--brand-accent-text", light ? b.textLight : b.textDark);
  s.setProperty("--brand-accent-soft", hexToSoft(b.accent));
  document.documentElement.setAttribute("data-gym", key);
  document.querySelectorAll("[data-gym-name]").forEach(function (el) {
    el.textContent = b.nombre;
  });
}

function hexToSoft(hex) {
  var n = parseInt(hex.slice(1), 16);
  return "rgb(" + (n >> 16) + " " + ((n >> 8) & 255) + " " + (n & 255) + " / 0.15)";
}

document.addEventListener("DOMContentLoaded", function () {
  applyBrandName();
});
