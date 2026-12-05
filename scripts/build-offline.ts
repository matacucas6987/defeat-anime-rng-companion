import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const TMP_BUILD_DIR = path.join(ROOT, '.offline-build');
const TMP_STAGE_DIR = path.join(ROOT, '.offline-stage');
const PACKAGE_DIR_NAME = 'Defeat-Anime-RNG-Companion-Offline';
const ZIP_NAME = 'Defeat-Anime-RNG-Companion-Offline.zip';
const ROOT_ZIP_PATH = path.join(ROOT, ZIP_NAME);
const PUBLIC_ZIP_DIR = path.join(ROOT, 'public', 'downloads');
const PUBLIC_ZIP_PATH = path.join(PUBLIC_ZIP_DIR, ZIP_NAME);

async function run() {
  console.log('1/4 Compilando bundle autónomo IIFE (cero CORS en file://)...');
  fs.rmSync(TMP_BUILD_DIR, { recursive: true, force: true });
  fs.rmSync(TMP_STAGE_DIR, { recursive: true, force: true });

  const offlineBuiltAt = new Date().toISOString();
  const offlineVersion = `2.4.0-portable-${offlineBuiltAt.replace(/[-:TZ.]/g, '').slice(0, 12)}`;

  await build({
    root: ROOT,
    configFile: false,
    mode: 'production',
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(offlineVersion),
      __APP_BUILT_AT__: JSON.stringify(offlineBuiltAt),
    },
    plugins: [react(), tailwindcss()],
    build: {
      outDir: TMP_BUILD_DIR,
      emptyOutDir: true,
      target: 'es2022',
      sourcemap: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        input: path.join(ROOT, 'src', 'main.tsx'),
        output: {
          format: 'iife',
          name: 'DefeatAnimeRngCompanion',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
    logLevel: 'warn',
  });

  const jsPath = path.join(TMP_BUILD_DIR, 'bundle.js');
  const cssPath = path.join(TMP_BUILD_DIR, 'bundle.css');
  if (!fs.existsSync(jsPath) || !fs.existsSync(cssPath)) {
    throw new Error('No se generaron bundle.js y bundle.css en .offline-build');
  }

  const rawJs = fs.readFileSync(jsPath, 'utf8');
  const rawCss = fs.readFileSync(cssPath, 'utf8');
  const iconSvg = fs.readFileSync(path.join(ROOT, 'public', 'icon.svg'), 'utf8');
  const iconDataUri = `data:image/svg+xml;base64,${Buffer.from(iconSvg, 'utf8').toString('base64')}`;

  // Escape any closing script/style tag sequences safely inside inline payloads
  const safeJs = rawJs.replace(/<\/script/gi, '<\\/script');
  const safeCss = rawCss.replace(/<\/style/gi, '<\\/style');

  const standaloneHtml = `<!doctype html>
<html lang="es" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#09090f" />
    <title>Defeat Anime RNG — Companion App (Edición Portátil Offline)</title>
    <link rel="icon" type="image/svg+xml" href="${iconDataUri}" />
    <style>${safeCss}</style>
  </head>
  <body class="bg-[#09090f] text-slate-100 antialiased selection:bg-fuchsia-500/30 selection:text-fuchsia-200">
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

  console.log('2/4 Preparando carpeta portátil (HTML único + lanzador Windows + guía)...');
  const pkgDir = path.join(TMP_STAGE_DIR, PACKAGE_DIR_NAME);
  fs.mkdirSync(pkgDir, { recursive: true });

  const htmlFileName = 'Defeat-Anime-RNG-Companion-Offline.html';
  fs.writeFileSync(path.join(pkgDir, htmlFileName), standaloneHtml, 'utf8');

  const windowsBat = `@echo off
setlocal
set "APP_FILE=%~dp0${htmlFileName}"
set "APP_URL=file:///%APP_FILE:\\=/%"

rem Intentar abrir en modo ventana de aplicacion nativa (Edge o Chrome)
if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --window-size=1280,820
  exit /b 0
)
if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --window-size=1280,820
  exit /b 0
)
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --window-size=1280,820
  exit /b 0
)
if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --window-size=1280,820
  exit /b 0
)

rem Respaldo: abrir en el navegador predeterminado
start "" "%APP_FILE%"
`;
  fs.writeFileSync(path.join(pkgDir, 'Abrir-App-Windows.bat'), windowsBat.replace(/\r?\n/g, '\r\n'), 'utf8');

  const readmeTxt = `============================================================
  DEFEAT ANIME RNG — COMPANION APP (EDICION PORTATIL OFFLINE)
============================================================

Esta copia funciona 100% SIN INTERNET, sin instalar Node ni servidores.
Incluye toda la base de datos oficial, Calculadora DPS (parche actual),
Builds BiS, Farmeo, Sinergias, Rastreador RNG y Tradeos.

COMO ABRIRLA:
1) En Windows (modo ventana tipo app de escritorio):
   - Descomprime todo el archivo .zip.
   - Haz doble clic en "Abrir-App-Windows.bat".

2) En cualquier PC (Windows / Mac / Linux) o celular Android:
   - Haz doble clic o abre directamente "Defeat-Anime-RNG-Companion-Offline.html"
     con Chrome, Edge, Brave, Firefox o Safari.

CONSEJO OFFLINE:
- Si no tienes internet, pulsa "Imagenes Trello: OFFLINE" en la barra
  lateral para usar los avatares locales instantaneos sin consumir datos.
- Puedes importar un nuevo archivo .json de Trello cuando el juego
  reciba una actualizacion usando el boton "Importar Trello JSON".
`;
  fs.writeFileSync(path.join(pkgDir, 'LEEME-OFFLINE.txt'), readmeTxt.replace(/\r?\n/g, '\r\n'), 'utf8');

  console.log('3/4 Empaquetando archivo .zip autocontenido...');
  fs.mkdirSync(PUBLIC_ZIP_DIR, { recursive: true });
  if (fs.existsSync(ROOT_ZIP_PATH)) fs.unlinkSync(ROOT_ZIP_PATH);
  if (fs.existsSync(PUBLIC_ZIP_PATH)) fs.unlinkSync(PUBLIC_ZIP_PATH);

  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${pkgDir}' -DestinationPath '${ROOT_ZIP_PATH}' -CompressionLevel Optimal -Force`,
    ],
    { stdio: 'inherit' },
  );

  fs.copyFileSync(ROOT_ZIP_PATH, PUBLIC_ZIP_PATH);

  console.log('4/4 Limpiando temporales...');
  fs.rmSync(TMP_BUILD_DIR, { recursive: true, force: true });
  fs.rmSync(TMP_STAGE_DIR, { recursive: true, force: true });

  const htmlSizeKb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
  const zipSizeKb = (fs.statSync(ROOT_ZIP_PATH).size / 1024).toFixed(1);
  console.log(`OK! HTML autonomo: ${htmlSizeKb} KB | ZIP portatil: ${zipSizeKb} KB`);
  console.log(` -> Raiz: ${ROOT_ZIP_PATH}`);
  console.log(` -> Web:  ${PUBLIC_ZIP_PATH}`);
}

run().catch((err) => {
  console.error('Error al construir paquete offline:', err);
  process.exit(1);
});
