import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import entornoMovil from "./mobile-env.cjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WWW = path.join(ROOT, "www");
const { apiUrl: API_URL, permiteHttp: PERMITE_HTTP } = entornoMovil.leerEntornoMovil();

if (API_URL && !/^https?:\/\/[^\s/]+/i.test(API_URL)) {
  console.error(`ORDERSYNC_API_URL no es válida: "${API_URL}". Debe ser como https://ordersync.onrender.com`);
  process.exit(1);
}

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function copyDir(src, dst, filterFn = () => true) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (!filterFn(srcPath, entry)) continue;
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath, filterFn);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

resetDir(WWW);

// 1. Copiar páginas HTML de la raíz e inyectar js/api-config.js antes de js/app.js
for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".html")) continue;
  let html = fs.readFileSync(path.join(ROOT, entry.name), "utf8");
  if (!html.includes("js/api-config.js")) {
    html = html.replace(
      /<script\s+src="js\/app\.js([^"]*)"\s*><\/script>/i,
      '<script src="js/api-config.js?v=20261215"></script>\n  <script src="js/app.js$1"></script>'
    );
  }
  fs.writeFileSync(path.join(WWW, entry.name), html, "utf8");
}

// 2. Punto de entrada inicial para Capacitor (equivale a "/" -> indexcliente.html en FastAPI)
fs.writeFileSync(
  path.join(WWW, "index.html"),
  `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="refresh" content="0;url=indexcliente.html" />
  <title>OrderSync</title>
  <script>window.location.replace("indexcliente.html");</script>
</head>
<body></body>
</html>
`,
  "utf8"
);

// 3. Copiar CSS y JS
fs.copyFileSync(path.join(ROOT, "styles.css"), path.join(WWW, "styles.css"));
copyDir(path.join(ROOT, "js"), path.join(WWW, "js"));

// 4. Escribir URL del backend para el APK (si se definió ORDERSYNC_API_URL)
fs.writeFileSync(
  path.join(WWW, "js", "api-config.js"),
  `window.ORDERSYNC_API_URL = ${JSON.stringify(API_URL)};\nwindow.ORDERSYNC_PERMITE_HTTP = ${PERMITE_HTTP};\n`,
  "utf8"
);

// 5. Copiar imágenes base del sitio (excluyendo HTML/CSS duplicados en imagenes/ y subidas locales privadas)
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".ico", ".svg"]);
copyDir(path.join(ROOT, "imagenes"), path.join(WWW, "imagenes"), (srcPath, entry) => {
  const rel = path.relative(path.join(ROOT, "imagenes"), srcPath).replace(/\\/g, "/");
  if (entry.isDirectory()) {
    return rel !== "perfiles" && rel !== "sitio" && rel !== "productos";
  }
  return IMAGE_EXTS.has(path.extname(entry.name).toLowerCase());
});

console.log(`Bundle móvil generado en ${WWW}`);
console.log(`ORDERSYNC_API_URL=${API_URL || "(no fijada; el APK la pedirá en la pantalla de login)"}`);
console.log(`Servidores http:// permitidos: ${PERMITE_HTTP ? "SÍ (APK de pruebas en red local)" : "no (solo https://)"}`);
